import { Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AiAnalysisFallback,
  AiAnalysisSource,
  AiAnalysisStatus,
  AiFeature,
} from '../../generated/prisma/enums.js';
import { AiGateway } from '../../infra/ai/ai-gateway.service.js';
import { AnonymizerService } from '../../infra/ai/anonymizer.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { SystemSettingsService } from '../../infra/settings/system-settings.service.js';
import type { AbilityStats } from '../progress/ability-stats.types.js';
import {
  ANALYSIS_SYSTEM,
  analysisPayload,
  analysisPrompt,
  analysisSchema,
  fakeAnalysis,
  toContent,
  WEAKNESS_PREFIX,
  type AnalysisContent,
} from './analysis.js';
import { ruleAdvice } from './rule-advice.js';

interface Outcome {
  source: AiAnalysisSource;
  fallbackReason: AiAnalysisFallback | null;
  content: AnalysisContent;
  model: string | null;
}

/** Lỗi của cổng AI → lý do dùng lời khuyên theo quy tắc */
export function fallbackOf(error: AppException): AiAnalysisFallback {
  if (error.code === ErrorCode.AI_QUOTA_EXCEEDED) return AiAnalysisFallback.USER_QUOTA_EXCEEDED;
  // Cổng AI chỉ kèm resetAt khi ngân sách chung trong ngày đã hết
  const details = error.details as { resetAt?: string } | undefined;
  if (error.code === ErrorCode.AI_UNAVAILABLE && details?.resetAt) {
    return AiAnalysisFallback.AI_BUDGET_EXHAUSTED;
  }
  return AiAnalysisFallback.AI_ERROR;
}

/**
 * Chạy một lượt phân tích (job của hàng đợi): ẩn danh hóa số liệu, gọi AI qua cổng AI (giữ lượt, model
 * dự phòng, thử lại, kiểm tra cấu trúc, ghi nhật ký). AI lỗi hoặc hết lượt thì lưu lời khuyên theo
 * quy tắc kèm lý do, lượt phân tích vẫn kết thúc DONE
 */
@Injectable()
export class AnalysisRunnerService {
  private readonly logger = new Logger(AnalysisRunnerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiGateway,
    private readonly anonymizer: AnonymizerService,
    private readonly settings: SystemSettingsService,
  ) {}

  /** Gemini thật thì hàng đợi giới hạn tốc độ; dữ liệu mẫu thì không */
  get usesRealAi(): boolean {
    return !this.ai.usesFake;
  }

  async process(analysisId: string): Promise<void> {
    const analysis = await this.prisma.aiAnalysis.findUnique({
      where: { id: analysisId },
      select: {
        studentId: true,
        status: true,
        stats: true,
        student: { select: { user: { select: { fullName: true, email: true } } } },
      },
    });
    if (analysis?.status !== AiAnalysisStatus.PENDING) return;

    const stats = analysis.stats as unknown as AbilityStats;
    const outcome = await this.generate(analysis.studentId, stats, [
      analysis.student.user.email,
      analysis.student.user.fullName,
    ]);

    // Chỉ lượt còn PENDING (job chạy lặp do quét lượt kẹt thì lần sau không ghi đè)
    await this.prisma.aiAnalysis.updateMany({
      where: { id: analysisId, status: AiAnalysisStatus.PENDING },
      data: {
        status: AiAnalysisStatus.DONE,
        source: outcome.source,
        fallbackReason: outcome.fallbackReason,
        content: outcome.content as unknown as Prisma.InputJsonValue,
        model: outcome.model,
        completedAt: new Date(),
      },
    });
  }

  private async generate(
    studentId: string,
    stats: AbilityStats,
    identifiers: string[],
  ): Promise<Outcome> {
    const pseudonyms = this.anonymizer.pseudonymize(stats.weaknesses, WEAKNESS_PREFIX);
    const prompt = analysisPrompt(analysisPayload(stats, pseudonyms.codes));
    try {
      // Tên chỉ một chữ (An, Hà) dễ trùng chữ thường gặp nên chỉ chặn họ tên đầy đủ
      this.anonymizer.assertAnonymous(
        prompt,
        identifiers.filter((value) => value.trim().includes(' ') || value.includes('@')),
      );
      const { analysisDailyLimit, swGradingReservedPercent } = await this.settings.get('ai');
      const result = await this.ai.generate({
        feature: AiFeature.ANALYSIS,
        userId: studentId,
        userDailyLimit: analysisDailyLimit,
        // Dùng chung phần ngân sách với giải thích đáp án, không đụng phần giữ cho chấm Speaking/Writing
        budgetPercent: 100 - swGradingReservedPercent,
        schema: analysisSchema(pseudonyms.codes),
        systemInstruction: ANALYSIS_SYSTEM,
        prompt,
        temperature: 0.3,
        fake: () => fakeAnalysis(stats, pseudonyms.codes),
      });
      return {
        source: AiAnalysisSource.AI,
        fallbackReason: null,
        content: toContent(result.data, pseudonyms),
        model: result.model,
      };
    } catch (error) {
      // Lỗi khác (CSDL, Redis) thì ném ra để BullMQ thử lại job
      if (!(error instanceof AppException)) throw error;
      const fallbackReason = fallbackOf(error);
      this.logger.warn(`Phân tích năng lực dùng lời khuyên theo quy tắc (${fallbackReason})`);
      return {
        source: AiAnalysisSource.RULE,
        fallbackReason,
        content: ruleAdvice(stats),
        model: null,
      };
    }
  }
}

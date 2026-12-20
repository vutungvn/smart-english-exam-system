import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AiAnalysisSource, AiAnalysisStatus, AiFeature } from '../../generated/prisma/enums.js';
import { AiGateway } from '../../infra/ai/ai-gateway.service.js';
import { formatVietnamTime } from '../../infra/ai/ai-quota.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { SystemSettingsService } from '../../infra/settings/system-settings.service.js';
import type { AiQuota } from '../ai-explanations/ai-explanations.types.js';
import { AbilityStatsService } from '../progress/ability-stats.service.js';
import type { AbilityStats } from '../progress/ability-stats.types.js';
import type { AiAnalysisLatest, AiAnalysisRequest, AiAnalysisView } from './ai-analyses.types.js';
import { AnalysisQueueService } from './analysis-queue.service.js';
import { fingerprintOf, type AnalysisContent } from './analysis.js';

const analysisSelect = {
  id: true,
  status: true,
  source: true,
  fallbackReason: true,
  content: true,
  stats: true,
  fingerprint: true,
  model: true,
  createdAt: true,
  completedAt: true,
} satisfies Prisma.AiAnalysisSelect;

type AnalysisRow = Prisma.AiAnalysisGetPayload<{ select: typeof analysisSelect }>;

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/**
 * AI phân tích năng lực (SPRINT-60 phần 2): học viên yêu cầu, hệ thống chạy nền rồi lưu lại. Điểm yếu
 * và con số do hệ thống tính (AbilityStatsService), AI chỉ diễn giải
 */
@Injectable()
export class AiAnalysesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiGateway,
    private readonly settings: SystemSettingsService,
    private readonly abilityStats: AbilityStatsService,
    private readonly queue: AnalysisQueueService,
  ) {}

  async request(user: AuthUser): Promise<AiAnalysisRequest> {
    const stats = await this.abilityStats.forStudent(user.id);
    if (!stats.enoughData) throw new AppException(ErrorCode.ANALYSIS_NOT_ENOUGH_DATA);

    // Đang có lượt chạy: trả lượt đó (bấm hai lần, mở hai tab)
    const pending = await this.findPending(user.id);
    if (pending) return this.toRequest(pending, false, user);

    // Số liệu không đổi so với lần AI viết gần nhất: dùng lại, không gọi AI, không tính lượt. Lần gần
    // nhất là lời khuyên theo quy tắc (AI lỗi, hết lượt) thì được gọi AI lại
    const fingerprint = fingerprintOf(stats);
    const latest = await this.findLatest(user.id);
    if (latest?.source === AiAnalysisSource.AI && latest.fingerprint === fingerprint) {
      return this.toRequest(latest, true, user);
    }

    const quota = await this.quota(user);
    if (quota.remaining <= 0) {
      throw new AppException(
        ErrorCode.AI_QUOTA_EXCEEDED,
        `Bạn đã dùng hết ${quota.limit} lượt phân tích năng lực bằng AI hôm nay, ` +
          `lượt mới có lúc ${formatVietnamTime(quota.resetAt)}`,
        { limit: quota.limit, resetAt: quota.resetAt.toISOString() },
      );
    }

    let created: AnalysisRow;
    try {
      created = await this.prisma.aiAnalysis.create({
        data: {
          studentId: user.id,
          stats: stats as unknown as Prisma.InputJsonValue,
          fingerprint,
        },
        select: analysisSelect,
      });
    } catch (error) {
      // Hai yêu cầu cùng lúc: chỉ mục duy nhất một phần chặn lượt PENDING thứ hai
      if (!isUniqueViolation(error)) throw error;
      // Lượt kia có thể đã chạy xong ngay sau đó: trả lần mới nhất
      const existing = (await this.findPending(user.id)) ?? (await this.findLatest(user.id));
      if (!existing) throw error;
      return this.toRequest(existing, false, user);
    }
    await this.queue.enqueue([created.id]);
    return this.toRequest(created, false, user, quota);
  }

  async latest(user: AuthUser): Promise<AiAnalysisLatest> {
    const [latest, quota] = await Promise.all([this.findLatest(user.id), this.quota(user)]);
    if (!latest) return { analysis: null, statsChanged: false, quota };

    // Lượt đang chạy thì chưa cần so số liệu
    let statsChanged = false;
    if (latest.status === AiAnalysisStatus.DONE) {
      const stats = await this.abilityStats.forStudent(user.id);
      statsChanged = fingerprintOf(stats) !== latest.fingerprint;
    }
    return { analysis: this.toView(latest), statsChanged, quota };
  }

  /** Chỉ lượt phân tích của chính học viên; của người khác coi như không có */
  async findOne(id: string, user: AuthUser): Promise<AiAnalysisView> {
    const analysis = await this.prisma.aiAnalysis.findFirst({
      where: { id, studentId: user.id },
      select: analysisSelect,
    });
    if (!analysis) throw new AppException(ErrorCode.ANALYSIS_NOT_FOUND);
    return this.toView(analysis);
  }

  private findPending(studentId: string): Promise<AnalysisRow | null> {
    return this.prisma.aiAnalysis.findFirst({
      where: { studentId, status: AiAnalysisStatus.PENDING },
      select: analysisSelect,
    });
  }

  private findLatest(studentId: string): Promise<AnalysisRow | null> {
    return this.prisma.aiAnalysis.findFirst({
      where: { studentId },
      orderBy: { createdAt: 'desc' },
      select: analysisSelect,
    });
  }

  private async quota(user: AuthUser): Promise<AiQuota> {
    const { analysisDailyLimit } = await this.settings.get('ai');
    return this.ai.usage(AiFeature.ANALYSIS, user.id, analysisDailyLimit);
  }

  private async toRequest(
    row: AnalysisRow,
    reused: boolean,
    user: AuthUser,
    quota?: AiQuota,
  ): Promise<AiAnalysisRequest> {
    return { analysis: this.toView(row), reused, quota: quota ?? (await this.quota(user)) };
  }

  private toView(row: AnalysisRow): AiAnalysisView {
    return {
      id: row.id,
      status: row.status,
      source: row.source,
      fallbackReason: row.fallbackReason,
      content: row.content as unknown as AnalysisContent | null,
      stats: row.stats as unknown as AbilityStats,
      model: row.model,
      createdAt: row.createdAt,
      completedAt: row.completedAt,
    };
  }
}

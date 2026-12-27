import { Injectable, Logger } from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { AiCallStatus, AiFeature } from '../../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SystemSettingsService } from '../settings/system-settings.service.js';
import { AiProvider, AiProviderError } from './ai-provider.js';
import {
  budgetKey,
  embeddingBudgetKey,
  featureBudgetKey,
  formatVietnamTime,
  nextPacificMidnight,
  pacificDay,
  userQuotaKey,
} from './ai-quota.js';
import { AiQuotaService } from './ai-quota.service.js';
import {
  EMBEDDING_DIMENSIONS,
  type AiEmbedRequest,
  type AiGenerateRequest,
  type AiGenerateResult,
  type AiProviderResponse,
  type AiQuotaScope,
  type AiQuotaStatus,
  type AiReservation,
  type AiStreamRequest,
  type AiStreamResult,
  type AiTodayUsage,
} from './ai.types.js';
import { FakeAiProvider } from './fake-ai.provider.js';

/** Số lần gọi tối đa với mỗi model khi lỗi tạm thời (5xx, quá thời gian chờ, kết quả sai cấu trúc) */
const MAX_TRIES_PER_MODEL = 2;
const RETRY_BASE_MS = 1000;
/** Gói Free cho 1.000 đoạn/ngày với model embedding: chừa 100 phòng khi bộ đếm lệch với Google */
const EMBEDDING_DAILY_BUDGET = 900;

/** Trả lời từng đoạn: một lần gọi quá mức này chưa có chữ thì thử lại hoặc đổi model */
const STREAM_TRY_MS = 15_000;
/** Tổng thời gian chờ chữ đầu tiên, tính cả các lần thử lại */
const STREAM_FIRST_TEXT_MS = 30_000;
/** Tổng thời gian của cả câu trả lời */
const STREAM_TOTAL_MS = 90_000;
const STREAM_MAX_OUTPUT_TOKENS = 4096;

const FEATURE_LABEL: Record<AiFeature, string> = {
  [AiFeature.EXPLANATION]: 'giải thích đáp án bằng AI',
  [AiFeature.SW_GRADING]: 'chấm Speaking/Writing bằng AI',
  [AiFeature.ANALYSIS]: 'phân tích năng lực bằng AI',
  [AiFeature.EMBEDDING]: 'tìm tài liệu bằng AI',
  [AiFeature.CHAT]: 'hỏi trợ giảng AI',
};

interface UsageEntry {
  request: Pick<AiQuotaScope, 'feature' | 'userId'>;
  model: string;
  startedAt: number;
  status: AiCallStatus;
  response?: Pick<AiProviderResponse, 'inputTokens' | 'outputTokens'>;
  errorCode?: string;
}

/** Chờ lâu dần (1s, 2s…) cộng thêm chút ngẫu nhiên để các yêu cầu thử lại không dồn cùng lúc */
function retryDelay(attempt: number): number {
  return RETRY_BASE_MS * 2 ** (attempt - 1) + Math.random() * 250;
}

/** Một lần gọi trả lời từng đoạn; error có khi hỏng giữa chừng, text là phần đã nhận */
interface StreamAttempt {
  text: string;
  truncated: boolean;
  inputTokens: number;
  outputTokens: number;
  error?: AiProviderError;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Mọi lượt gọi AI đi qua đây (Mục 7.4): giữ lượt (của người dùng, trong ngân sách chung) → gọi model
 * chính, hết lượt (429) thì sang model dự phòng, lỗi tạm thời thì thử lại → kiểm tra kết quả bằng Zod
 * → ghi ai_usage_logs. Thất bại thì trả lại lượt đã giữ. Không log nội dung gửi và nhận
 */
@Injectable()
export class AiGateway {
  private readonly logger = new Logger(AiGateway.name);

  constructor(
    private readonly provider: AiProvider,
    private readonly quota: AiQuotaService,
    private readonly prisma: PrismaService,
    private readonly settings: SystemSettingsService,
  ) {}

  /** Đang dùng dữ liệu mẫu (chưa có GEMINI_API_KEY) */
  get usesFake(): boolean {
    return this.provider instanceof FakeAiProvider;
  }

  /** Model theo thứ tự gọi: model chính, rồi model dự phòng */
  get models(): readonly string[] {
    return this.provider.models;
  }

  async generate<T>(request: AiGenerateRequest<T>): Promise<AiGenerateResult<T>> {
    const taken = await this.take(request);
    try {
      return await this.call(request);
    } catch (error) {
      // Lượt gọi thất bại không tính vào hạn mức
      await this.giveBack(taken);
      throw error;
    }
  }

  /**
   * Giữ một lượt trước khi gọi stream. Tách riêng vì hội thoại phải biết còn lượt rồi mới lưu tin, còn
   * câu trả lời chạy nền sau khi đã phản hồi trình duyệt
   */
  async reserve(scope: AiQuotaScope): Promise<AiReservation> {
    const taken = await this.take(scope);
    let released = false;
    return {
      release: async () => {
        if (released) return;
        released = true;
        await this.giveBack(taken);
      },
    };
  }

  /**
   * Trả lời từng đoạn (chatbot). Chưa có chữ thì thử lại, đổi model như generate; đã có chữ thì không
   * đổi model (hai model viết nối nhau sẽ lệch ý) mà trả incomplete. Ném AI_UNAVAILABLE khi không
   * nhận được chữ nào; nơi gọi tự trả lại lượt đã giữ bằng reserve
   */
  async stream(request: AiStreamRequest): Promise<AiStreamResult> {
    const startedAt = Date.now();
    const firstTextBy = startedAt + STREAM_FIRST_TEXT_MS;
    const doneBy = startedAt + STREAM_TOTAL_MS;

    for (const model of this.provider.models) {
      for (let attempt = 1; attempt <= MAX_TRIES_PER_MODEL; attempt++) {
        if (request.signal.aborted) return { status: 'stopped', text: '', model: null };
        if (Date.now() >= firstTextBy) throw new AppException(ErrorCode.AI_UNAVAILABLE);

        const callStartedAt = Date.now();
        const result = await this.readStream(
          request,
          model,
          Math.min(firstTextBy, callStartedAt + STREAM_TRY_MS),
          doneBy,
        );
        // Biến riêng: request.signal đổi trạng thái trong lúc chờ
        const stopped = request.signal.aborted;
        const { text, error } = result;
        const usage = { request, model, startedAt: callStartedAt, response: result };

        if (stopped || (text && !error)) {
          await this.log({ ...usage, status: AiCallStatus.SUCCESS });
          const status = stopped ? 'stopped' : result.truncated ? 'incomplete' : 'done';
          return { status, text, model };
        }
        await this.log({
          ...usage,
          status: error ? AiCallStatus.FAILED : AiCallStatus.INVALID_OUTPUT,
          errorCode: error && (error.status ? String(error.status) : 'TIMEOUT'),
        });
        const reason = error ? (error.status ?? 'quá thời gian chờ') : 'không có nội dung';
        if (text) {
          this.logger.warn(`${model} ngắt giữa câu trả lời (${reason})`);
          return { status: 'incomplete', text, model };
        }
        if (error?.status === 429) {
          this.logger.warn(`${model} hết lượt (429), chuyển sang model dự phòng`);
          break;
        }
        if (error?.status !== undefined && error.status < 500) {
          this.logger.error(`${model} từ chối yêu cầu (${error.status}): ${error.message}`);
          throw new AppException(ErrorCode.AI_UNAVAILABLE);
        }
        this.logger.warn(`${model} chưa trả lời được (${reason}, lần ${attempt})`);
        // Đã chờ hết một lần gọi: sang model khác, thử lại thì model dự phòng không còn thời gian
        if (Date.now() - callStartedAt >= STREAM_TRY_MS) break;
        if (attempt < MAX_TRIES_PER_MODEL) {
          await sleep(retryDelay(attempt), undefined, { signal: request.signal }).catch(() => {});
        }
      }
    }
    throw new AppException(ErrorCode.AI_UNAVAILABLE);
  }

  /** Đọc một lần gọi tới khi xong, lỗi, bị hủy hoặc quá hạn; không bao giờ ném AiProviderError */
  private async readStream(
    request: AiStreamRequest,
    model: string,
    firstTextBy: number,
    doneBy: number,
  ): Promise<StreamAttempt> {
    const result: StreamAttempt = { text: '', truncated: false, inputTokens: 0, outputTokens: 0 };
    const timeout = new AbortController();
    const signal = AbortSignal.any([request.signal, timeout.signal]);
    const expire = () => timeout.abort();
    let timer = setTimeout(expire, firstTextBy - Date.now());

    // Không chỉ dựa vào thư viện dừng theo signal: tự ngừng chờ ngay khi bị hủy
    let onAbort = () => {};
    const aborted = new Promise<never>((_, reject) => {
      onAbort = () => reject(new AiProviderError('Đã hủy hoặc quá thời gian chờ'));
      signal.addEventListener('abort', onAbort, { once: true });
    });
    aborted.catch(() => {});

    const chunks = this.provider
      .streamText({
        model,
        systemInstruction: request.systemInstruction,
        messages: request.messages,
        attachments: request.attachments ?? [],
        temperature: request.temperature ?? 0.4,
        maxOutputTokens: request.maxOutputTokens ?? STREAM_MAX_OUTPUT_TOKENS,
        signal,
        fake: request.fake,
      })
      [Symbol.asyncIterator]();
    try {
      for (;;) {
        const next = await Promise.race([chunks.next(), aborted]);
        if (next.done) return result;
        const chunk = next.value;
        result.inputTokens = chunk.inputTokens ?? result.inputTokens;
        result.outputTokens = chunk.outputTokens ?? result.outputTokens;
        result.truncated ||= chunk.truncated ?? false;
        if (!chunk.text) continue;
        if (!result.text) {
          clearTimeout(timer);
          timer = setTimeout(expire, doneBy - Date.now());
        }
        result.text += chunk.text;
        request.onText(chunk.text);
      }
    } catch (error) {
      if (!(error instanceof AiProviderError)) throw error;
      return { ...result, error };
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      // Đóng kết nối còn mở; không chờ vì nguồn có thể đang treo
      timeout.abort();
      void Promise.resolve(chunks.return?.()).catch(() => {});
    }
  }

  /** Model tạo vector đang dùng, lưu kèm từng vector */
  get embeddingModel(): string {
    return this.provider.embeddingModel;
  }

  /**
   * Tạo vector cho các đoạn văn bản (RAG), đúng thứ tự đầu vào. Hạn mức đếm riêng theo số đoạn, không
   * trừ vào ngân sách sinh nội dung. Không có model dự phòng vì vector của hai model không so sánh được
   */
  async embed(request: AiEmbedRequest): Promise<number[][]> {
    const amount = request.items.length;
    if (amount === 0) return [];

    const now = new Date();
    const key = embeddingBudgetKey(pacificDay(now));
    // Dữ liệu mẫu không gọi Google nên không tính lượt
    const counted = !this.usesFake;
    const limit = Math.min(request.dailyCap ?? EMBEDDING_DAILY_BUDGET, EMBEDDING_DAILY_BUDGET);
    if (counted && !(await this.quota.take(key, limit, amount))) {
      throw new AppException(ErrorCode.AI_UNAVAILABLE, 'Đã dùng hết lượt tạo vector hôm nay', {
        resetAt: nextPacificMidnight(now).toISOString(),
      });
    }
    try {
      return await this.callEmbed(request);
    } catch (error) {
      if (counted) await this.quota.give(key, amount);
      throw error;
    }
  }

  /** Lượt hôm nay của người dùng cho một tính năng (hiện trên giao diện) */
  async usage(feature: AiFeature, userId: string, limit: number): Promise<AiQuotaStatus> {
    const now = new Date();
    const key = userQuotaKey(feature, userId, pacificDay(now));
    const used = Math.min(await this.quota.used(key), limit);
    return { limit, used, remaining: limit - used, resetAt: nextPacificMidnight(now) };
  }

  /** Lượt hôm nay của cả hệ thống, tách theo tính năng (khối "Hôm nay" ở trang Thống kê AI) */
  async today(): Promise<AiTodayUsage> {
    const now = new Date();
    const day = pacificDay(now);
    const features = Object.values(AiFeature);
    const [used, embedded, ...counts] = await Promise.all([
      this.quota.used(budgetKey(day)),
      this.quota.used(embeddingBudgetKey(day)),
      ...features.map((feature) => this.quota.used(featureBudgetKey(feature, day))),
    ]);
    const byFeature = Object.fromEntries(
      features.map((feature, index) => [feature, Math.max(0, counts[index])]),
    ) as Record<AiFeature, number>;
    return {
      used: Math.max(0, used),
      byFeature,
      embedding: { used: Math.max(0, embedded), limit: EMBEDDING_DAILY_BUDGET },
      resetAt: nextPacificMidnight(now),
    };
  }

  /** Giữ lượt của người dùng rồi lượt trong ngân sách chung; trả các key đã giữ để trả lại khi lỗi */
  private async take(request: AiQuotaScope): Promise<string[]> {
    const now = new Date();
    const day = pacificDay(now);
    const taken: string[] = [];

    const limit = request.userDailyLimit;
    if (request.userId && limit !== undefined) {
      const key = userQuotaKey(request.feature, request.userId, day);
      if (!(await this.quota.take(key, limit))) {
        const resetAt = nextPacificMidnight(now);
        throw new AppException(
          ErrorCode.AI_QUOTA_EXCEEDED,
          `Bạn đã dùng hết ${limit} lượt ${FEATURE_LABEL[request.feature]} hôm nay, ` +
            `lượt mới có lúc ${formatVietnamTime(resetAt)}`,
          { limit, resetAt: resetAt.toISOString() },
        );
      }
      taken.push(key);
    }

    // Mỗi tính năng chỉ dùng một phần ngân sách chung, chừa lượt cho tính năng khác. Nhân trước rồi
    // mới chia để không lệch do số thực
    const { dailyBudget } = await this.settings.get('ai');
    const budget = Math.floor((dailyBudget * (request.budgetPercent ?? 100)) / 100);
    if (!(await this.quota.take(budgetKey(day), budget))) {
      await this.giveBack(taken);
      // resetAt: hàng đợi chấm Speaking/Writing hoãn tới lúc này thay vì báo lỗi
      throw new AppException(
        ErrorCode.AI_UNAVAILABLE,
        'Hệ thống đã dùng hết lượt AI hôm nay, vui lòng thử lại sau',
        { resetAt: nextPacificMidnight(now).toISOString() },
      );
    }
    taken.push(budgetKey(day));
    // Chỉ để thống kê: không giới hạn nên luôn lấy được
    await this.quota.take(featureBudgetKey(request.feature, day), Number.POSITIVE_INFINITY);
    taken.push(featureBudgetKey(request.feature, day));
    return taken;
  }

  private async giveBack(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.quota.give(key)));
  }

  private async call<T>(request: AiGenerateRequest<T>): Promise<AiGenerateResult<T>> {
    const jsonSchema = z.toJSONSchema(request.schema);

    for (const model of this.provider.models) {
      for (let attempt = 1; attempt <= MAX_TRIES_PER_MODEL; attempt++) {
        const startedAt = Date.now();
        try {
          const response = await this.provider.generateJson({
            model,
            systemInstruction: request.systemInstruction,
            prompt: request.prompt,
            attachments: request.attachments ?? [],
            jsonSchema,
            temperature: request.temperature ?? 0.2,
            fake: request.fake,
          });
          const parsed = request.schema.safeParse(parseJson(response.text));
          if (parsed.success) {
            await this.log({ request, model, startedAt, status: AiCallStatus.SUCCESS, response });
            return { data: parsed.data, model };
          }
          await this.log({
            request,
            model,
            startedAt,
            status: AiCallStatus.INVALID_OUTPUT,
            response,
          });
          this.logger.warn(
            `${model} trả kết quả sai cấu trúc (${request.feature}, lần ${attempt})`,
          );
        } catch (error) {
          if (!(error instanceof AiProviderError)) throw error;
          await this.log({
            request,
            model,
            startedAt,
            status: AiCallStatus.FAILED,
            errorCode: error.status ? String(error.status) : 'TIMEOUT',
          });
          // Model này hết lượt (theo phút hoặc theo ngày): sang model dự phòng
          if (error.status === 429) {
            this.logger.warn(`${model} hết lượt (429), chuyển sang model dự phòng`);
            break;
          }
          // 4xx khác (key sai, yêu cầu sai cấu trúc): thử lại cũng vậy
          if (error.status !== undefined && error.status < 500) {
            this.logger.error(`${model} từ chối yêu cầu (${error.status}): ${error.message}`);
            throw new AppException(ErrorCode.AI_UNAVAILABLE);
          }
          this.logger.warn(
            `${model} lỗi tạm thời (${error.status ?? 'quá thời gian chờ'}, lần ${attempt})`,
          );
        }
        if (attempt < MAX_TRIES_PER_MODEL) await sleep(retryDelay(attempt));
      }
    }
    throw new AppException(ErrorCode.AI_UNAVAILABLE);
  }

  private async callEmbed(request: AiEmbedRequest): Promise<number[][]> {
    const model = this.provider.embeddingModel;
    const usage = { request: { feature: AiFeature.EMBEDDING, userId: request.userId }, model };

    for (let attempt = 1; attempt <= MAX_TRIES_PER_MODEL; attempt++) {
      const startedAt = Date.now();
      try {
        const vectors = await this.provider.embed(request);
        const valid =
          vectors.length === request.items.length &&
          vectors.every((vector) => vector.length === EMBEDDING_DIMENSIONS);
        await this.log({
          ...usage,
          startedAt,
          status: valid ? AiCallStatus.SUCCESS : AiCallStatus.INVALID_OUTPUT,
        });
        if (valid) return vectors;
        // Sai số vector hoặc số chiều là do model hoặc cấu hình: gọi lại cũng vậy
        this.logger.error(`${model} trả sai số vector hoặc số chiều`);
        break;
      } catch (error) {
        if (!(error instanceof AiProviderError)) throw error;
        await this.log({
          ...usage,
          startedAt,
          status: AiCallStatus.FAILED,
          errorCode: error.status ? String(error.status) : 'TIMEOUT',
        });
        this.logger.warn(
          `${model} không tạo được vector (${error.status ?? 'quá thời gian chờ'}, lần ${attempt})`,
        );
        // 429 (hết lượt) và 4xx khác: thử lại ngay cũng vậy
        if (error.status !== undefined && error.status < 500) break;
      }
      if (attempt < MAX_TRIES_PER_MODEL) await sleep(retryDelay(attempt));
    }
    throw new AppException(ErrorCode.AI_UNAVAILABLE);
  }

  /** Ghi ai_usage_logs: chỉ số liệu, không ghi nội dung gửi và nhận */
  private async log(entry: UsageEntry): Promise<void> {
    try {
      await this.prisma.aiUsageLog.create({
        data: {
          userId: entry.request.userId,
          feature: entry.request.feature,
          model: entry.model,
          status: entry.status,
          inputTokens: entry.response?.inputTokens ?? 0,
          outputTokens: entry.response?.outputTokens ?? 0,
          latencyMs: Date.now() - entry.startedAt,
          errorCode: entry.errorCode,
        },
      });
    } catch (error) {
      // Lỗi ghi nhật ký không được làm hỏng lượt gọi AI
      this.logger.error(`Không ghi được ai_usage_logs: ${(error as Error).message}`);
    }
  }
}

import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { Queue, Worker, type ConnectionOptions, type RedisOptions } from 'bullmq';
import type { Env } from '../../config/env.schema.js';
import { AiAnalysisStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { AnalysisRunnerService } from './analysis-runner.service.js';

export const ANALYSIS_QUEUE = 'ai-analysis';

interface AnalysisJobData {
  analysisId: string;
}

const JOB_ATTEMPTS = 3;
const BACKOFF_MS = 5000;
/**
 * Gemini Flash-Lite gói Free: 15 lượt/phút, chấm Speaking/Writing đã dùng 12; phân tích lấy 2, chừa
 * 1 cho giải thích đáp án
 */
const GEMINI_PER_MINUTE = 2;
/** Lượt PENDING không đổi quá lâu (server tắt giữa chừng, Redis lỗi lúc đưa vào hàng đợi): đưa lại */
const STUCK_AFTER_MS = 2 * 60_000;

/**
 * Hàng đợi phân tích năng lực bằng BullMQ, mỗi lượt một job (jobId = id lượt phân tích nên đưa vào
 * nhiều lần vẫn chỉ một job). Riêng với hàng đợi chấm Speaking/Writing để không tranh lượt AI
 */
@Injectable()
export class AnalysisQueueService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AnalysisQueueService.name);
  private readonly connection: ConnectionOptions;
  private readonly backoffMs: number;
  private queue?: Queue<AnalysisJobData>;
  private worker?: Worker<AnalysisJobData>;

  constructor(
    config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
    private readonly runner: AnalysisRunnerService,
  ) {
    const url: string = config.get('REDIS_URL', { infer: true });
    this.connection = { url, maxRetriesPerRequest: null } satisfies RedisOptions;
    this.backoffMs = config.get('NODE_ENV', { infer: true }) === 'test' ? 100 : BACKOFF_MS;
  }

  onApplicationBootstrap(): void {
    this.queue = new Queue<AnalysisJobData>(ANALYSIS_QUEUE, { connection: this.connection });
    this.worker = new Worker<AnalysisJobData>(
      ANALYSIS_QUEUE,
      (job) => this.runner.process(job.data.analysisId),
      {
        connection: this.connection,
        concurrency: 1,
        ...(this.runner.usesRealAi
          ? { limiter: { max: GEMINI_PER_MINUTE, duration: 60_000 } }
          : {}),
      },
    );
    this.queue.on('error', (error) => this.logger.error(`Lỗi hàng đợi: ${error.message}`));
    this.worker.on('error', (error) => this.logger.error(`Lỗi worker phân tích: ${error.message}`));
    void this.requeueStuck();
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }

  /** Đưa lượt phân tích vào hàng đợi. Lỗi Redis chỉ ghi log: lần quét lượt kẹt sau sẽ đưa lại */
  async enqueue(analysisIds: string[]): Promise<void> {
    if (!this.queue || analysisIds.length === 0) return;
    try {
      await this.queue.addBulk(
        analysisIds.map((analysisId) => ({
          name: 'analyze',
          data: { analysisId },
          opts: {
            jobId: analysisId,
            attempts: JOB_ATTEMPTS,
            backoff: { type: 'exponential', delay: this.backoffMs },
            removeOnComplete: true,
            removeOnFail: true,
          },
        })),
      );
    } catch (error) {
      this.logger.error(
        `Không đưa được ${analysisIds.length} lượt phân tích vào hàng đợi: ${(error as Error).message}`,
      );
    }
  }

  /** Mỗi phút: lượt PENDING kẹt thì đưa lại; lượt đang có job thì BullMQ bỏ qua */
  @Interval(60_000)
  async requeueStuck(): Promise<void> {
    try {
      const stuck = await this.prisma.aiAnalysis.findMany({
        where: {
          status: AiAnalysisStatus.PENDING,
          updatedAt: { lt: new Date(Date.now() - STUCK_AFTER_MS) },
        },
        orderBy: { updatedAt: 'asc' },
        take: 100,
        select: { id: true },
      });
      await this.enqueue(stuck.map((row) => row.id));
    } catch (error) {
      this.logger.error(`Không quét được lượt phân tích kẹt: ${(error as Error).message}`);
    }
  }
}

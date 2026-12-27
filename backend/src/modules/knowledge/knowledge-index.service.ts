import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Env } from '../../config/env.schema.js';
import { Prisma } from '../../generated/prisma/client.js';
import { KnowledgeSource, QuestionStatus, QuestionType } from '../../generated/prisma/enums.js';
import { AiGateway } from '../../infra/ai/ai-gateway.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { explanationChunk, planSync, type KnowledgeChunkDraft } from './knowledge-chunk.js';

const BATCH_SIZE = 20;
/** Gói Free: 100 đoạn/phút, 30.000 token/phút. 20 đoạn mỗi 15 giây là 80 đoạn/phút */
const BATCH_PAUSE_MS = 15_000;
/** Gemini lỗi hoặc hết lượt: nghỉ rồi mới thử lại, không gọi dồn mỗi phút */
const PAUSE_AFTER_ERROR_MS = 10 * 60_000;
const LOCK_KEY = 'knowledge:sync-lock';
/** Gia hạn sau mỗi lô; server tắt giữa chừng thì khóa tự hết hạn */
const LOCK_TTL_SECONDS = 180;

export interface KnowledgeSyncResult {
  removed: number;
  embedded: number;
}

/**
 * Giữ kho kiến thức (knowledge_chunks) khớp với dữ liệu gốc: mỗi phút so mã băm, xóa đoạn cũ, tạo vector
 * cho đoạn còn thiếu theo từng lô. Lô nào xong lưu ngay nên hết lượt giữa chừng thì lần sau làm tiếp
 */
@Injectable()
export class KnowledgeIndexService implements OnApplicationShutdown {
  private readonly logger = new Logger(KnowledgeIndexService.name);
  private readonly autoSync: boolean;
  private pausedUntil = 0;
  private stopping = false;

  constructor(
    config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly ai: AiGateway,
  ) {
    // Test tự gọi sync() để chủ động thời điểm
    this.autoSync = config.get('NODE_ENV', { infer: true }) !== 'test';
  }

  onApplicationShutdown(): void {
    this.stopping = true;
  }

  @Interval('knowledge-sync', 60_000)
  async autoRun(): Promise<void> {
    if (!this.autoSync || Date.now() < this.pausedUntil) return;
    try {
      await this.sync();
    } catch (error) {
      this.pausedUntil = Date.now() + PAUSE_AFTER_ERROR_MS;
      this.logger.warn(
        `Chưa cập nhật xong kho kiến thức, thử lại sau 10 phút: ${(error as Error).message}`,
      );
    }
  }

  /** Cập nhật kho; null khi một lượt khác đang chạy */
  async sync(): Promise<KnowledgeSyncResult | null> {
    const locked = await this.redis.set(LOCK_KEY, '1', 'EX', LOCK_TTL_SECONDS, 'NX');
    if (locked !== 'OK') return null;
    try {
      return await this.run();
    } finally {
      await this.redis.del(LOCK_KEY);
    }
  }

  private async run(): Promise<KnowledgeSyncResult> {
    const model = this.ai.embeddingModel;
    const [drafts, stored] = await Promise.all([
      this.explanationDrafts(),
      this.prisma.knowledgeChunk.findMany({
        where: { source: KnowledgeSource.EXPLANATION },
        select: { id: true, sourceKey: true, contentHash: true, model: true },
      }),
    ]);
    const { obsoleteIds, missing } = planSync(drafts, stored, model);

    if (obsoleteIds.length > 0) {
      await this.prisma.knowledgeChunk.deleteMany({ where: { id: { in: obsoleteIds } } });
    }

    let embedded = 0;
    while (embedded < missing.length && !this.stopping) {
      if (embedded > 0 && !this.ai.usesFake) {
        await sleep(BATCH_PAUSE_MS, undefined, { ref: false });
      }
      const batch = missing.slice(embedded, embedded + BATCH_SIZE);
      const vectors = await this.ai.embed({
        kind: 'document',
        items: batch.map(({ title, content }) => ({ title, text: content })),
        userId: null,
      });
      await this.save(batch, vectors, model);
      embedded += batch.length;
      await this.redis.expire(LOCK_KEY, LOCK_TTL_SECONDS);
      this.logger.log(`Kho kiến thức: đã tạo vector ${embedded}/${missing.length} đoạn`);
    }
    return { removed: obsoleteIds.length, embedded };
  }

  /** Câu trắc nghiệm đã dùng, chưa xóa; câu ngừng dùng (INACTIVE) vẫn giữ vì còn trong bài đã nộp */
  private async explanationDrafts(): Promise<KnowledgeChunkDraft[]> {
    const questions = await this.prisma.question.findMany({
      where: {
        deletedAt: null,
        status: { not: QuestionStatus.DRAFT },
        type: QuestionType.SINGLE_CHOICE,
        explanation: { not: null },
      },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        skill: true,
        part: true,
        content: true,
        explanation: true,
        topic: { select: { name: true } },
        options: {
          orderBy: { orderIndex: 'asc' },
          select: { label: true, content: true, isCorrect: true },
        },
      },
    });
    return questions.map(explanationChunk).filter((draft) => draft !== null);
  }

  /** SQL tay vì Prisma chưa hỗ trợ kiểu vector */
  private async save(
    drafts: readonly KnowledgeChunkDraft[],
    vectors: readonly number[][],
    model: string,
  ): Promise<void> {
    const rows = drafts.map(
      (draft, index) => Prisma.sql`(
        ${draft.source}::knowledge_source, ${draft.sourceKey}, ${draft.questionId}::uuid,
        ${draft.title}, ${draft.content}, ${draft.contentHash}, ${model},
        ${JSON.stringify(vectors[index])}::vector
      )`,
    );
    await this.prisma.$executeRaw`
      INSERT INTO knowledge_chunks
        (source, source_key, question_id, title, content, content_hash, model, embedding)
      VALUES ${Prisma.join(rows)}
      ON CONFLICT (source_key) DO UPDATE SET
        title = EXCLUDED.title,
        content = EXCLUDED.content,
        content_hash = EXCLUDED.content_hash,
        model = EXCLUDED.model,
        embedding = EXCLUDED.embedding,
        updated_at = now()`;
  }
}

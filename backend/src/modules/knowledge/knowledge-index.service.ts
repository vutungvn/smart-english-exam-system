import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Env } from '../../config/env.schema.js';
import { Prisma } from '../../generated/prisma/client.js';
import {
  KnowledgeIndexStatus,
  KnowledgeSource,
  QuestionStatus,
  QuestionType,
} from '../../generated/prisma/enums.js';
import { AppException } from '../../common/errors/app.exception.js';
import { AiGateway } from '../../infra/ai/ai-gateway.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import {
  explanationChunk,
  noteChunks,
  planSync,
  type KnowledgeChunkDraft,
  type StoredChunk,
} from './knowledge-chunk.js';

const BATCH_SIZE = 20;
/** Gói Free: 100 đoạn/phút, 30.000 token/phút. 20 đoạn mỗi 15 giây là 80 đoạn/phút */
const BATCH_PAUSE_MS = 15_000;
/** Mỗi ghi chú một lượt gọi (2–7 đoạn): nghỉ ngắn để nạp nhiều ghi chú vẫn dưới 30.000 token/phút */
const NOTE_PAUSE_MS = 2_000;
/** Lời giải thích chỉ dùng tới mức này, phần còn lại của 900 đoạn/ngày dành cho ghi chú và câu hỏi */
const EXPLANATION_DAILY_CAP = 700;
/** Nhiều ghi chú lỗi liên tiếp thường do Gemini: dừng, phần chưa làm vẫn "Đang xử lý" */
const MAX_NOTE_FAILURES = 3;
/** Gemini lỗi hoặc hết lượt: nghỉ rồi mới thử lại, không gọi dồn mỗi phút */
const PAUSE_AFTER_ERROR_MS = 10 * 60_000;
const LOCK_KEY = 'knowledge:sync-lock';
/** Gia hạn sau mỗi lô; server tắt giữa chừng thì khóa tự hết hạn */
const LOCK_TTL_SECONDS = 180;

type Db = Pick<PrismaService, '$executeRaw'>;

/** Hết lượt trong ngày (khác Gemini lỗi): AiGateway gửi kèm lúc có lượt mới */
function isOutOfQuota(error: unknown): boolean {
  return (
    error instanceof AppException &&
    typeof error.details === 'object' &&
    error.details !== null &&
    'resetAt' in error.details
  );
}

export interface KnowledgeSyncResult {
  removed: number;
  embedded: number;
}

/**
 * Giữ kho kiến thức (knowledge_chunks) khớp với dữ liệu gốc: mỗi phút so mã băm, xóa đoạn cũ, tạo vector
 * cho đoạn còn thiếu. Ghi chú làm trước, và chen vào giữa các lô lời giải thích, để nhập nhiều câu hỏi
 * không làm admin chờ lâu. Phần nào xong lưu ngay nên hết lượt giữa chừng thì lần sau làm tiếp
 */
@Injectable()
export class KnowledgeIndexService implements OnApplicationShutdown {
  private readonly logger = new Logger(KnowledgeIndexService.name);
  private readonly autoSync: boolean;
  /** Chỉ tạm dừng lời giải thích; ghi chú tự hẹn giờ thử lại theo từng bài */
  private explanationsPausedUntil = 0;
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
    if (!this.autoSync) return;
    try {
      await this.sync({ explanations: Date.now() >= this.explanationsPausedUntil });
    } catch (error) {
      this.explanationsPausedUntil = Date.now() + PAUSE_AFTER_ERROR_MS;
      this.logger.warn(
        `Chưa cập nhật xong kho kiến thức, thử lại sau 10 phút: ${(error as Error).message}`,
      );
    }
  }

  /** Cập nhật kho, trả số đoạn lời giải thích đã xóa, đã tạo; null khi một lượt khác đang chạy */
  async sync({ explanations = true } = {}): Promise<KnowledgeSyncResult | null> {
    const locked = await this.redis.set(LOCK_KEY, '1', 'EX', LOCK_TTL_SECONDS, 'NX');
    if (locked !== 'OK') return null;
    try {
      await this.syncNotes();
      return explanations ? await this.syncExplanations() : { removed: 0, embedded: 0 };
    } finally {
      await this.redis.del(LOCK_KEY);
    }
  }

  /** Tạo vector cho ghi chú đang bật mà kho còn thiếu. Một ghi chú lỗi không chặn ghi chú khác */
  private async syncNotes(): Promise<void> {
    const model = this.ai.embeddingModel;
    const [notes, stored] = await Promise.all([
      this.prisma.knowledgeNote.findMany({
        where: { isActive: true },
        // Bài vừa sửa làm trước
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        select: { id: true, title: true, content: true, indexStatus: true, indexFailedAt: true },
      }),
      this.prisma.knowledgeChunk.findMany({
        where: { source: KnowledgeSource.NOTE },
        select: { id: true, noteId: true, sourceKey: true, contentHash: true, model: true },
      }),
    ]);
    const storedByNote = new Map<string | null, StoredChunk[]>();
    for (const chunk of stored) {
      storedByNote.set(chunk.noteId, [...(storedByNote.get(chunk.noteId) ?? []), chunk]);
    }

    const retryBefore = Date.now() - PAUSE_AFTER_ERROR_MS;
    const pending = notes.filter((note) => {
      if (note.indexStatus === KnowledgeIndexStatus.PENDING) return true;
      if (note.indexStatus === KnowledgeIndexStatus.FAILED) {
        return (note.indexFailedAt?.getTime() ?? 0) <= retryBefore;
      }
      // Đang "Sẵn sàng" nhưng đổi model hoặc đổi cách chia đoạn: làm lại
      const plan = planSync(noteChunks(note), storedByNote.get(note.id) ?? [], model);
      return plan.missing.length + plan.obsoleteIds.length > 0;
    });

    let failures = 0;
    for (const [index, note] of pending.entries()) {
      if (this.stopping || failures >= MAX_NOTE_FAILURES) return;
      if (index > 0 && !this.ai.usesFake) await sleep(NOTE_PAUSE_MS, undefined, { ref: false });
      await this.redis.expire(LOCK_KEY, LOCK_TTL_SECONDS);
      try {
        await this.indexNote(note, model);
        failures = 0;
      } catch (error) {
        if (isOutOfQuota(error)) {
          this.logger.warn('Hết lượt tạo vector hôm nay, ghi chú còn lại chờ lượt mới');
          return;
        }
        failures++;
        this.logger.warn(`Ghi chú ${note.id} chưa tạo được vector: ${(error as Error).message}`);
        // Đã bị sửa trong lúc xử lý thì giữ PENDING để làm bản mới
        await this.prisma.knowledgeNote.updateMany({
          where: { id: note.id, title: note.title, content: note.content, isActive: true },
          data: { indexStatus: KnowledgeIndexStatus.FAILED, indexFailedAt: new Date() },
        });
      }
    }
  }

  private async indexNote(
    note: { id: string; title: string; content: string },
    model: string,
  ): Promise<void> {
    const drafts = noteChunks(note);
    const vectors = await this.ai.embed({
      kind: 'document',
      items: drafts.map(({ title, content }) => ({ title, text: content })),
      userId: null,
    });
    await this.prisma.$transaction(async (tx) => {
      // Khóa dòng rồi so lại nội dung: admin sửa, tắt hoặc xóa trong lúc chờ Gemini thì bỏ kết quả này
      const current = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM knowledge_notes
        WHERE id = ${note.id}::uuid AND is_active
          AND title = ${note.title} AND content = ${note.content}
        FOR UPDATE`;
      if (current.length === 0) return;
      await tx.knowledgeChunk.deleteMany({ where: { noteId: note.id } });
      await this.save(tx, drafts, vectors, model);
      await tx.knowledgeNote.update({
        where: { id: note.id },
        data: { indexStatus: KnowledgeIndexStatus.READY, indexFailedAt: null },
      });
    });
  }

  private async syncExplanations(): Promise<KnowledgeSyncResult> {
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
      // Ghi chú admin vừa lưu không phải chờ hết các lô
      if (embedded > 0) await this.syncNotes();
      const batch = missing.slice(embedded, embedded + BATCH_SIZE);
      const vectors = await this.ai.embed({
        kind: 'document',
        items: batch.map(({ title, content }) => ({ title, text: content })),
        userId: null,
        dailyCap: EXPLANATION_DAILY_CAP,
      });
      await this.save(this.prisma, batch, vectors, model);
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
    db: Db,
    drafts: readonly KnowledgeChunkDraft[],
    vectors: readonly number[][],
    model: string,
  ): Promise<void> {
    const rows = drafts.map(
      (draft, index) => Prisma.sql`(
        ${draft.source}::knowledge_source, ${draft.sourceKey}, ${draft.questionId}::uuid,
        ${draft.noteId}::uuid,        ${draft.title}, ${draft.content}, ${draft.contentHash}, ${model},
        ${JSON.stringify(vectors[index])}::vector
      )`,
    );
    await db.$executeRaw`
      INSERT INTO knowledge_chunks
        (source, source_key, question_id, note_id, title, content, content_hash, model, embedding)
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

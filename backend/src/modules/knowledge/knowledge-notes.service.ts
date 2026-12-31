import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { fieldError } from '../../common/errors/field-error.js';
import type { WithMeta } from '../../common/types/api-response.js';
import { paginate, toPrismaPage } from '../../common/utils/pagination.js';
import { Prisma } from '../../generated/prisma/client.js';
import { KnowledgeIndexStatus, KnowledgeSource } from '../../generated/prisma/enums.js';
import { AuditContext, type AuditSnapshot } from '../../infra/audit/audit-context.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import type {
  CreateKnowledgeNoteDto,
  KnowledgeNoteQueryDto,
  UpdateKnowledgeNoteDto,
} from './dto/knowledge-note.dto.js';
import {
  KNOWLEDGE_NOTE_STATUSES,
  noteStatus,
  partError,
  statusFilter,
} from './knowledge-note-rules.js';
import { KnowledgeSearchService } from './knowledge-search.service.js';
import type {
  KnowledgeNoteDetail,
  KnowledgeNoteItem,
  KnowledgeSearchResult,
  KnowledgeStats,
} from './knowledge-notes.types.js';

const itemSelect = {
  id: true,
  title: true,
  category: true,
  skill: true,
  part: true,
  isActive: true,
  indexStatus: true,
  updatedAt: true,
} satisfies Prisma.KnowledgeNoteSelect;
const detailSelect = {
  ...itemSelect,
  content: true,
  createdAt: true,
} satisfies Prisma.KnowledgeNoteSelect;

type ItemRow = Prisma.KnowledgeNoteGetPayload<{ select: typeof itemSelect }>;
type DetailRow = Prisma.KnowledgeNoteGetPayload<{ select: typeof detailSelect }>;

function withStatus<T extends ItemRow>(row: T): Omit<T, 'indexStatus'> & KnowledgeNoteItem {
  const { indexStatus, ...note } = row;
  return { ...note, status: noteStatus({ isActive: row.isActive, indexStatus }) };
}

function snapshot(note: DetailRow): AuditSnapshot {
  const { title, category, skill, part, isActive, content } = note;
  return { title, category, skill, part, isActive, content };
}

/** Prisma báo P2002 khi trùng chỉ mục uq_knowledge_notes_title */
function rethrowTitleExists(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw fieldError('title', 'Đã có ghi chú với tiêu đề này');
  }
  throw error;
}

/**
 * Admin quản lý ghi chú của chatbot. Ghi chú đổi nội dung, bị tắt hoặc bị xóa thì các đoạn cũ mất ngay
 * trong cùng giao dịch, chatbot không bao giờ trả lời theo nội dung cũ; KnowledgeIndexService tạo đoạn
 * mới ở lượt chạy kế tiếp (tối đa khoảng 1 phút)
 */
@Injectable()
export class KnowledgeNotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditContext,
    private readonly search: KnowledgeSearchService,
  ) {}

  async list(query: KnowledgeNoteQueryDto): Promise<WithMeta<KnowledgeNoteItem[]>> {
    const where: Prisma.KnowledgeNoteWhereInput = {
      category: query.category,
      skill: query.skill,
      ...(query.status && statusFilter(query.status)),
      ...(query.q && { title: { contains: query.q.normalize('NFC'), mode: 'insensitive' } }),
    };
    const [notes, total] = await Promise.all([
      this.prisma.knowledgeNote.findMany({
        where,
        select: itemSelect,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        ...toPrismaPage(query),
      }),
      this.prisma.knowledgeNote.count({ where }),
    ]);
    return paginate(notes.map(withStatus), total, query);
  }

  async stats(): Promise<KnowledgeStats> {
    const [counts, explanations] = await Promise.all([
      Promise.all(
        KNOWLEDGE_NOTE_STATUSES.map((status) =>
          this.prisma.knowledgeNote.count({ where: statusFilter(status) }),
        ),
      ),
      this.prisma.knowledgeChunk.count({ where: { source: KnowledgeSource.EXPLANATION } }),
    ]);
    const [processing, ready, failed, disabled] = counts;
    return {
      notes: processing + ready + failed + disabled,
      ready,
      processing,
      failed,
      disabled,
      explanations,
    };
  }

  async get(id: string): Promise<KnowledgeNoteDetail> {
    return withStatus(await this.findOrThrow(id));
  }

  async create(dto: CreateKnowledgeNoteDto): Promise<KnowledgeNoteDetail> {
    const skill = dto.skill ?? null;
    const part = dto.part ?? null;
    this.assertPart(skill, part);
    try {
      const note = await this.prisma.knowledgeNote.create({
        data: {
          title: dto.title,
          category: dto.category,
          skill,
          part,
          content: dto.content,
          isActive: dto.isActive ?? true,
        },
        select: detailSelect,
      });
      this.audit.setEntityId(note.id);
      this.audit.setAfter(snapshot(note));
      return withStatus(note);
    } catch (error) {
      rethrowTitleExists(error);
    }
  }

  async update(id: string, dto: UpdateKnowledgeNoteDto): Promise<KnowledgeNoteDetail> {
    const note = await this.findOrThrow(id);
    const lockedAt = new Date(dto.updatedAt);
    if (note.updatedAt.getTime() !== lockedAt.getTime()) {
      throw new AppException(ErrorCode.VERSION_CONFLICT);
    }
    const skill = dto.skill === undefined ? note.skill : dto.skill;
    const part = dto.part === undefined ? note.part : dto.part;
    this.assertPart(skill, part);

    const isActive = dto.isActive ?? note.isActive;
    const changed =
      (dto.title !== undefined && dto.title !== note.title) ||
      (dto.content !== undefined && dto.content !== note.content);
    // Đổi nhóm, kỹ năng, Part không ảnh hưởng nội dung đoạn nên không phải tạo lại vector
    const reindex = changed || isActive !== note.isActive;

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.knowledgeNote.updateMany({
          where: { id, updatedAt: lockedAt },
          data: {
            title: dto.title,
            category: dto.category,
            skill,
            part,
            content: dto.content,
            isActive,
            updatedAt: new Date(),
            ...(reindex && { indexStatus: KnowledgeIndexStatus.PENDING, indexFailedAt: null }),
          },
        });
        if (count === 0) throw new AppException(ErrorCode.VERSION_CONFLICT);
        if (reindex) await tx.knowledgeChunk.deleteMany({ where: { noteId: id } });
        return tx.knowledgeNote.findUniqueOrThrow({ where: { id }, select: detailSelect });
      });
      this.audit.setBefore(snapshot(note));
      this.audit.setAfter(snapshot(updated));
      return withStatus(updated);
    } catch (error) {
      rethrowTitleExists(error);
    }
  }

  /** Thử tạo vector lại ngay ở lượt chạy kế tiếp, không chờ đủ 10 phút. Ghi chú không lỗi thì giữ nguyên */
  async retry(id: string): Promise<KnowledgeNoteDetail> {
    await this.findOrThrow(id);
    await this.prisma.knowledgeNote.updateMany({
      where: { id, isActive: true, indexStatus: KnowledgeIndexStatus.FAILED },
      data: { indexStatus: KnowledgeIndexStatus.PENDING, indexFailedAt: null },
    });
    return this.get(id);
  }

  /** Xóa hẳn; các đoạn xóa theo (ON DELETE CASCADE) */
  async remove(id: string): Promise<void> {
    const note = await this.findOrThrow(id);
    await this.prisma.knowledgeNote.deleteMany({ where: { id } });
    this.audit.setBefore(snapshot(note));
  }

  async trySearch(userId: string, question: string): Promise<KnowledgeSearchResult> {
    const { minSimilarity } = this.search;
    const hits = await this.search.searchNotes(userId, question);
    return {
      minSimilarity,
      hits: hits.flatMap(({ noteId, title, content, similarity }) =>
        noteId
          ? [{ noteId, title, content, similarity, relevant: similarity >= minSimilarity }]
          : [],
      ),
    };
  }

  private assertPart(skill: ItemRow['skill'], part: number | null): void {
    const message = partError(skill, part);
    if (message) throw fieldError('part', message);
  }

  private async findOrThrow(id: string): Promise<DetailRow> {
    const note = await this.prisma.knowledgeNote.findUnique({
      where: { id },
      select: detailSelect,
    });
    if (!note) throw new AppException(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND);
    return note;
  }
}

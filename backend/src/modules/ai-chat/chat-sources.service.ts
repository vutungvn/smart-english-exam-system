import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { KnowledgeSource } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import type { KnowledgeHit } from '../knowledge/knowledge-search.service.js';
import type { ChatNoteSource, ChatSource, StoredSource } from './ai-chat.types.js';
import { ChatPapersService } from './chat-papers.service.js';

interface QuestionLocation {
  questionId: string;
  attemptId: string;
  examQuestionId: string;
}

/** Các đoạn cùng một tài liệu gộp thành một nguồn, giữ thứ tự liên quan */
export function toStoredSources(hits: readonly KnowledgeHit[]): StoredSource[] {
  const sources = new Map<string, StoredSource>();
  for (const { source, noteId, questionId, title } of hits) {
    const id = noteId ?? questionId;
    if (id && !sources.has(id)) sources.set(id, { source, id, title });
  }
  return [...sources.values()];
}

/** Nguồn tham khảo của câu trả lời: kiểm tra lại lúc xem, vì tài liệu có thể đã tắt, xóa hoặc bị khóa */
@Injectable()
export class ChatSourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly papers: ChatPapersService,
  ) {}

  /** Đổi dữ liệu đã lưu của nhiều tin sang dạng trả về, giữ đúng thứ tự đầu vào */
  async resolve(studentId: string, stored: StoredSource[][]): Promise<ChatSource[][]> {
    const idsOf = (source: KnowledgeSource) => [
      ...new Set(
        stored
          .flat()
          .filter((item) => item.source === source)
          .map((item) => item.id),
      ),
    ];
    const [notes, locations] = await Promise.all([
      this.activeNotes(idsOf(KnowledgeSource.NOTE)),
      this.locate(studentId, idsOf(KnowledgeSource.EXPLANATION)),
    ]);
    // Nhiều lời giải thích cùng chủ đề có tên giống nhau: ghi theo số câu và tên đề cho dễ phân biệt
    const papers = await this.papers.load(studentId, [
      ...new Set([...locations.values()].map((location) => location.attemptId)),
    ]);
    const titleAt = ({ attemptId, examQuestionId }: QuestionLocation) => {
      const paper = papers.get(attemptId);
      const question = paper?.questions.find((item) => item.examQuestionId === examQuestionId);
      return paper && question ? `Câu ${question.number} · ${paper.examTitle}` : null;
    };
    return stored.map((sources) =>
      sources.map(({ source, id, title }): ChatSource => {
        const location = locations.get(id);
        return {
          source,
          id,
          title: (location && titleAt(location)) ?? title,
          available: source === KnowledgeSource.NOTE ? notes.has(id) : location !== undefined,
          attemptId: location?.attemptId ?? null,
          examQuestionId: location?.examQuestionId ?? null,
        };
      }),
    );
  }

  /** Nội dung ghi chú khi học viên bấm vào nguồn */
  async note(id: string): Promise<ChatNoteSource> {
    const note = await this.prisma.knowledgeNote.findFirst({
      where: { id, isActive: true },
      select: { id: true, title: true, content: true },
    });
    if (!note) throw new AppException(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND);
    return note;
  }

  private async activeNotes(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.prisma.knowledgeNote.findMany({
      where: { id: { in: ids }, isActive: true },
      select: { id: true },
    });
    return new Set(rows.map((row) => row.id));
  }

  /** Bài đã nộp gần nhất có câu đó; câu đang nằm trong bài làm dở thì chưa được xem */
  private async locate(studentId: string, ids: string[]): Promise<Map<string, QuestionLocation>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<QuestionLocation[]>`
      SELECT DISTINCT ON (eq.question_id)
        eq.question_id AS "questionId", a.id AS "attemptId", eq.id AS "examQuestionId"
      FROM exam_attempts a
      JOIN exam_sections s ON s.exam_id = a.exam_id AND (a.section_id IS NULL OR a.section_id = s.id)
      JOIN exam_questions eq ON eq.section_id = s.id
      JOIN questions q ON q.id = eq.question_id AND q.deleted_at IS NULL
      WHERE a.student_id = ${studentId}::uuid
        AND a.status IN ('SUBMITTED', 'GRADED')
        AND eq.question_id = ANY(${ids}::uuid[])
        AND NOT EXISTS (
          SELECT 1 FROM exam_attempts p
          JOIN exam_sections ps ON ps.exam_id = p.exam_id
            AND (p.section_id IS NULL OR p.section_id = ps.id)
          JOIN exam_questions peq ON peq.section_id = ps.id
          WHERE p.student_id = a.student_id AND p.status = 'IN_PROGRESS'
            AND peq.question_id = eq.question_id
        )
      ORDER BY eq.question_id, a.submitted_at DESC`;
    return new Map(rows.map((row) => [row.questionId, row]));
  }
}

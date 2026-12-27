import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { KnowledgeSource } from '../../generated/prisma/enums.js';
import { AiGateway } from '../../infra/ai/ai-gateway.service.js';
import { AnonymizerService } from '../../infra/ai/anonymizer.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';

/** Số đoạn tối đa gửi kèm câu hỏi cho AI */
export const MAX_RESULTS = 4;
/** Một ghi chú không chiếm hết chỗ của các ghi chú khác */
const MAX_PER_SOURCE = 2;
/** Mức liên quan tối thiểu (cosine), chọn theo bộ câu hỏi đánh giá: npm run knowledge:eval */
export const MIN_SIMILARITY = 0.64;
/** Vector mẫu chỉ đếm từ trùng nhau nên mức liên quan thấp hơn hẳn Gemini */
const FAKE_MIN_SIMILARITY = 0.1;

export interface KnowledgeHit {
  source: KnowledgeSource;
  /** Có khi source = NOTE */
  noteId: string | null;
  /** Có khi source = EXPLANATION */
  questionId: string | null;
  title: string;
  content: string;
  /** Cosine giữa câu hỏi và đoạn, càng gần 1 càng liên quan */
  similarity: number;
}

/** Tìm tài liệu cho chatbot (RAG): so vector câu hỏi với các đoạn người hỏi được phép xem */
@Injectable()
export class KnowledgeSearchService {
  private readonly logger = new Logger(KnowledgeSearchService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiGateway,
    private readonly anonymizer: AnonymizerService,
  ) {}

  get minSimilarity(): number {
    return this.ai.usesFake ? FAKE_MIN_SIMILARITY : MIN_SIMILARITY;
  }

  /**
   * Tài liệu cho câu hỏi của học viên: ghi chú, và lời giải thích của câu đã nộp. RAG chỉ là phần bổ
   * sung nên tìm lỗi hoặc hết lượt thì trả rỗng, không làm hỏng câu trả lời của chatbot
   */
  async searchForStudent(studentId: string, question: string): Promise<KnowledgeHit[]> {
    try {
      const vector = await this.embedQuestion(question, studentId);
      const hits = await this.nearest(vector, studentId);
      return hits.filter((hit) => hit.similarity >= this.minSimilarity);
    } catch (error) {
      this.logger.warn(`Không tìm được tài liệu, bỏ qua RAG: ${(error as Error).message}`);
      return [];
    }
  }

  /** Ô thử tìm kiếm của admin: chỉ ghi chú, trả cả đoạn dưới ngưỡng; lỗi thì ném ra để admin biết */
  async searchNotes(userId: string, question: string): Promise<KnowledgeHit[]> {
    return this.nearest(await this.embedQuestion(question, userId), null);
  }

  private async embedQuestion(question: string, userId: string): Promise<number[]> {
    const text = this.anonymizer.maskContacts(question);
    const [vector] = await this.ai.embed({ kind: 'query', items: [{ text }], userId });
    return vector;
  }

  /**
   * Các đoạn gần nhất, chưa lọc theo ngưỡng. studentId = null: chỉ tìm trong ghi chú. Quyền xem nằm
   * ngay trong câu truy vấn: lấy ra rồi mới lọc thì đoạn hợp lệ có thể bị đoạn không được xem đẩy ra
   */
  async nearest(vector: readonly number[], studentId: string | null): Promise<KnowledgeHit[]> {
    const query = JSON.stringify(vector);
    const explanations = studentId
      ? Prisma.sql`OR (c.source = 'EXPLANATION'
          AND EXISTS (SELECT 1 FROM questions q WHERE q.id = c.question_id AND q.deleted_at IS NULL)
          AND EXISTS (${this.attemptsWith(studentId, Prisma.sql`a.status IN ('SUBMITTED', 'GRADED')`)})
          AND NOT EXISTS (${this.attemptsWith(studentId, Prisma.sql`a.status = 'IN_PROGRESS'`)}))`
      : Prisma.empty;

    return this.prisma.$queryRaw<KnowledgeHit[]>`
      SELECT source, note_id AS "noteId", question_id AS "questionId", title, content, similarity
      FROM (
        SELECT c.*, 1 - (c.embedding <=> ${query}::vector) AS similarity,
          row_number() OVER (
            PARTITION BY COALESCE(c.note_id, c.question_id)
            ORDER BY c.embedding <=> ${query}::vector
          ) AS rank
        FROM knowledge_chunks c
        WHERE c.model = ${this.ai.embeddingModel}
          AND ((c.source = 'NOTE' AND EXISTS (
            SELECT 1 FROM knowledge_notes n WHERE n.id = c.note_id AND n.is_active
          )) ${explanations})
      ) ranked
      WHERE rank <= ${MAX_PER_SOURCE}
      ORDER BY similarity DESC, id
      LIMIT ${MAX_RESULTS}`;
  }

  /** Bài làm của học viên có câu hỏi của đoạn c; bài luyện Part chỉ gồm câu của Part đó */
  private attemptsWith(studentId: string, status: Prisma.Sql): Prisma.Sql {
    return Prisma.sql`
      SELECT 1 FROM exam_attempts a
      JOIN exam_sections s ON s.exam_id = a.exam_id AND (a.section_id IS NULL OR a.section_id = s.id)
      JOIN exam_questions eq ON eq.section_id = s.id
      WHERE a.student_id = ${studentId}::uuid AND eq.question_id = c.question_id AND ${status}`;
  }
}

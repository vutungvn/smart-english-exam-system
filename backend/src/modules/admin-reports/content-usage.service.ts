import { Injectable } from '@nestjs/common';
import type { WithMeta } from '../../common/types/api-response.js';
import { paginate } from '../../common/utils/pagination.js';
import { Prisma } from '../../generated/prisma/client.js';
import type {
  Difficulty,
  ExamStatus,
  QuestionStatus,
  QuestionType,
  ScoringScale,
  Skill,
} from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { resolveRange } from '../admin-dashboard/dashboard-range.js';
import type { DashboardRange } from '../admin-dashboard/dashboard-range.js';
import type { DashboardRangeDto } from '../admin-dashboard/dto/dashboard-query.dto.js';
import { percentOf } from '../progress/progress-stats.js';
import type {
  ContentUsageReport,
  ExamUsageBrief,
  ExamUsageRow,
  PartUsage,
  QuestionUsageRow,
} from './admin-reports.types.js';
import type {
  ExamUsageQueryDto,
  ExamUsageSort,
  QuestionUsageQueryDto,
  QuestionUsageSort,
} from './dto/report-query.dto.js';
import {
  byPartOrder,
  containsPattern,
  inRange,
  limitSql,
  round1OrNull,
  roundOrNull,
  SUBMITTED,
} from './report-utils.js';

/** Bộ lọc bảng đề thi (danh sách và xuất tệp) */
export interface ExamUsageFilter {
  q?: string;
  scale?: ScoringScale;
  sort: ExamUsageSort;
}

/** Bộ lọc bảng câu hỏi (danh sách và xuất tệp) */
export interface QuestionUsageFilter {
  skill?: Skill;
  part?: number;
  sort: QuestionUsageSort;
}

const EXAM_SORT_SQL: Record<ExamUsageSort, Prisma.Sql> = {
  'submitted:desc': Prisma.sql`submitted DESC`,
  'started:desc': Prisma.sql`started DESC`,
  'completionRate:asc': Prisma.sql`"completionRate" ASC NULLS LAST`,
  'averageScore:desc': Prisma.sql`"averageScore" DESC NULLS LAST`,
  'publishedAt:desc': Prisma.sql`"publishedAt" DESC NULLS LAST`,
  'title:asc': Prisma.sql`title ASC`,
};

const QUESTION_SORT_SQL: Record<QuestionUsageSort, Prisma.Sql> = {
  'answered:desc': Prisma.sql`answered DESC`,
  'scorePercent:asc': Prisma.sql`"scorePercent" ASC NULLS LAST`,
  'scorePercent:desc': Prisma.sql`"scorePercent" DESC NULLS LAST`,
  'code:asc': Prisma.sql`code ASC NULLS LAST`,
};

interface RawExamRow {
  examId: string;
  title: string;
  authorName: string;
  scoringScale: ScoringScale;
  status: ExamStatus;
  publishedAt: Date | null;
  questionCount: number;
  started: number;
  submitted: number;
  students: number;
  averageScore: number | null;
  averageMinutes: number | null;
}

interface RawQuestionRow {
  questionId: string;
  code: string | null;
  skill: Skill;
  part: number;
  type: QuestionType;
  difficulty: Difficulty;
  status: QuestionStatus;
  deleted: boolean;
  excerpt: string;
  topicName: string;
  answered: number;
  correct: number;
  scorePercent: number | null;
}

/**
 * Báo cáo mức độ sử dụng đề thi, câu hỏi (SPRINT-70). Đề: lượt bắt đầu trong kỳ (tính cả lượt
 * hủy, khớp dashboard). Câu hỏi: câu trả lời trong các bài nộp trong kỳ; câu Speaking/Writing lấy
 * điểm chính thức (bản giáo viên nếu có, không thì bản AI)
 */
@Injectable()
export class ContentUsageReportService {
  constructor(private readonly prisma: PrismaService) {}

  async report(query: DashboardRangeDto): Promise<ContentUsageReport> {
    const range = resolveRange(query, new Date());
    const startedInRange = inRange(Prisma.sql`a.started_at`, range);

    const [[exams], [questions], topExams, partRows] = await Promise.all([
      this.prisma.$queryRaw<
        {
          publishedExams: number;
          usedExams: number;
          startedAttempts: number;
          submittedAttempts: number;
        }[]
      >`
        SELECT
          (SELECT COUNT(*) FROM exams
            WHERE deleted_at IS NULL AND kind = 'STANDARD' AND status = 'PUBLISHED')::int AS "publishedExams",
          COUNT(DISTINCT a.exam_id)::int AS "usedExams",
          COUNT(*)::int AS "startedAttempts",
          (COUNT(*) FILTER (WHERE a.status IN ${SUBMITTED}))::int AS "submittedAttempts"
        FROM exam_attempts a
        WHERE ${startedInRange}`,
      this.prisma.$queryRaw<{ activeQuestions: number; unusedQuestions: number }[]>`
        SELECT
          COUNT(*)::int AS "activeQuestions",
          (COUNT(*) FILTER (WHERE NOT EXISTS (
            SELECT 1 FROM exam_questions eq
            JOIN exam_sections s ON s.id = eq.section_id
            JOIN exams e ON e.id = s.exam_id AND e.deleted_at IS NULL AND e.kind = 'STANDARD'
            WHERE eq.question_id = q.id)))::int AS "unusedQuestions"
        FROM questions q
        WHERE q.deleted_at IS NULL AND q.status = 'ACTIVE'`,
      this.prisma.$queryRaw<ExamUsageBrief[]>`
        SELECT e.id AS "examId", e.title,
          COUNT(*)::int AS started,
          (COUNT(*) FILTER (WHERE a.status IN ${SUBMITTED}))::int AS submitted
        FROM exam_attempts a
        JOIN exams e ON e.id = a.exam_id
        WHERE ${startedInRange} AND e.kind = 'STANDARD'
        GROUP BY e.id, e.title
        ORDER BY submitted DESC, started DESC, e.title
        LIMIT 10`,
      // Gộp theo câu trước rồi mới theo Part: chỉ đọc bảng câu trả lời một lần, và mỗi câu thuộc
      // đúng một Part nên cộng questions các Part là số câu có người trả lời
      this.prisma.$queryRaw<(PartUsage & { questions: number })[]>`
        SELECT q.skill::text AS skill, q.part::int AS part,
          COUNT(*)::int AS questions,
          SUM(ans.answered)::int AS answered,
          (CASE WHEN bool_and(q.type IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE'))
            THEN SUM(ans.correct)::float * 100 / SUM(ans.answered)
            ELSE SUM(ans.score_sum) / NULLIF(SUM(ans.scored), 0) END)::float AS "scorePercent"
        FROM (
          SELECT question_id,
            COUNT(*) AS answered,
            COUNT(*) FILTER (WHERE is_correct) AS correct,
            COUNT(score_percent) AS scored,
            SUM(score_percent) AS score_sum
          FROM (${answersInRange(range)}) x
          GROUP BY question_id
        ) ans
        JOIN questions q ON q.id = ans.question_id
        GROUP BY q.skill, q.part`,
    ]);

    return {
      range: { from: range.from, to: range.to },
      generatedAt: new Date().toISOString(),
      summary: {
        ...exams,
        completionRate: percentOf(exams.submittedAttempts, exams.startedAttempts),
        ...questions,
        answeredQuestions: partRows.reduce((sum, row) => sum + row.questions, 0),
      },
      topExams,
      byPart: partRows
        .map(({ skill, part, answered, scorePercent }) => ({
          skill,
          part,
          answered,
          scorePercent: round1OrNull(scorePercent),
        }))
        .sort(byPartOrder),
    };
  }

  async listExams(query: ExamUsageQueryDto): Promise<WithMeta<ExamUsageRow[]>> {
    const range = resolveRange(query, new Date());
    const { rows, total } = await this.examRows(query, range, query);
    return paginate(rows, total, query);
  }

  async listQuestions(query: QuestionUsageQueryDto): Promise<WithMeta<QuestionUsageRow[]>> {
    const range = resolveRange(query, new Date());
    const { rows, total } = await this.questionRows(query, range, query);
    return paginate(rows, total, query);
  }

  async examRows(
    filter: ExamUsageFilter,
    range: DashboardRange,
    page?: { page: number; limit: number },
  ): Promise<{ rows: ExamUsageRow[]; total: number }> {
    const base = examQuery(filter, range);
    const [rows, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<(RawExamRow & { completionRate: number | null })[]>`
        SELECT *, (CASE WHEN started > 0 THEN submitted::float * 100 / started END) AS "completionRate"
        FROM (${base}) t
        ORDER BY ${EXAM_SORT_SQL[filter.sort]}, title ASC, "examId" ASC
        ${limitSql(page)}`,
      this.prisma.$queryRaw<{ total: number }[]>`SELECT COUNT(*)::int AS total FROM (${base}) t`,
    ]);
    return { rows: rows.map(toExamRow), total };
  }

  async questionRows(
    filter: QuestionUsageFilter,
    range: DashboardRange,
    page?: { page: number; limit: number },
  ): Promise<{ rows: QuestionUsageRow[]; total: number }> {
    const base = questionQuery(filter, range);
    const [rows, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<RawQuestionRow[]>`
        ${base}
        ORDER BY ${QUESTION_SORT_SQL[filter.sort]}, "questionId" ASC
        ${limitSql(page)}`,
      this.prisma.$queryRaw<{ total: number }[]>`SELECT COUNT(*)::int AS total FROM (${base}) t`,
    ]);
    return {
      rows: rows.map((row) => ({ ...row, scorePercent: round1OrNull(row.scorePercent) })),
      total,
    };
  }

  async countExams(filter: ExamUsageFilter, range: DashboardRange): Promise<number> {
    const [{ total }] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT COUNT(*)::int AS total FROM (${examQuery(filter, range)}) t`;
    return total;
  }

  async countQuestions(filter: QuestionUsageFilter, range: DashboardRange): Promise<number> {
    const [{ total }] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT COUNT(*)::int AS total FROM (${questionQuery(filter, range)}) t`;
    return total;
  }
}

/**
 * Câu đã trả lời trong các bài nộp trong kỳ: câu trắc nghiệm đã chọn phương án (is_correct có giá
 * trị), câu Writing có bài viết, câu Speaking có bài nói (kể cả bài nói đã tự xóa theo hạn lưu).
 * score_percent: điểm chính thức của câu Speaking/Writing (bản giáo viên, không có thì bản AI) quy
 * về % thang. Nối thẳng hai bản chấm (mỗi câu tối đa một bản mỗi loại) thay vì tra từng câu bằng
 * LATERAL: phần lớn là câu trắc nghiệm, không có bản chấm nào (SPRINT-78)
 */
function answersInRange(range: DashboardRange): Prisma.Sql {
  return Prisma.sql`
    SELECT eq.question_id, aa.is_correct,
      (COALESCE(teacher.score / NULLIF(teacher.max_score, 0), ai.score / NULLIF(ai.max_score, 0))
        * 100)::float AS score_percent
    FROM attempt_answers aa
    JOIN exam_attempts a ON a.id = aa.attempt_id
    JOIN exam_questions eq ON eq.id = aa.exam_question_id
    LEFT JOIN answer_assessments teacher
      ON teacher.attempt_answer_id = aa.id AND teacher.grader = 'TEACHER' AND teacher.status = 'DONE'
    LEFT JOIN answer_assessments ai
      ON ai.attempt_answer_id = aa.id AND ai.grader = 'AI' AND ai.status = 'DONE'
    WHERE a.status IN ${SUBMITTED} AND ${inRange(Prisma.sql`a.submitted_at`, range)}
      AND (aa.is_correct IS NOT NULL OR aa.text_answer IS NOT NULL
        OR aa.audio_key IS NOT NULL OR aa.audio_deleted_at IS NOT NULL)`;
}

/** Đề của giáo viên (không tính bộ luyện tập AI), chưa xóa; đề nháp chỉ hiện khi có lượt làm thử */
function examQuery(filter: ExamUsageFilter, range: DashboardRange): Prisma.Sql {
  const search = filter.q
    ? Prisma.sql`AND e.title ILIKE ${containsPattern(filter.q)}`
    : Prisma.empty;
  const scale = filter.scale
    ? Prisma.sql`AND e.scoring_scale = ${filter.scale}::scoring_scale`
    : Prisma.empty;

  return Prisma.sql`
    WITH att AS (
      SELECT a.exam_id,
        COUNT(*)::int AS started,
        (COUNT(*) FILTER (WHERE a.status IN ${SUBMITTED}))::int AS submitted,
        COUNT(DISTINCT a.student_id)::int AS students,
        (AVG(a.scaled_score) FILTER (WHERE a.mode = 'FULL' AND a.status IN ${SUBMITTED}))::float AS average_score,
        (AVG(EXTRACT(EPOCH FROM (a.submitted_at - a.started_at)) / 60)
          FILTER (WHERE a.mode = 'FULL' AND a.status IN ${SUBMITTED}))::float AS average_minutes
      FROM exam_attempts a
      WHERE ${inRange(Prisma.sql`a.started_at`, range)}
      GROUP BY a.exam_id
    )
    SELECT
      e.id AS "examId",
      e.title,
      u.full_name AS "authorName",
      e.scoring_scale::text AS "scoringScale",
      e.status::text AS status,
      e.published_at AS "publishedAt",
      (SELECT COUNT(*) FROM exam_questions eq
        JOIN exam_sections s ON s.id = eq.section_id
        WHERE s.exam_id = e.id)::int AS "questionCount",
      COALESCE(att.started, 0) AS started,
      COALESCE(att.submitted, 0) AS submitted,
      COALESCE(att.students, 0) AS students,
      att.average_score AS "averageScore",
      att.average_minutes AS "averageMinutes"
    FROM exams e
    JOIN users u ON u.id = e.author_id
    LEFT JOIN att ON att.exam_id = e.id
    WHERE e.deleted_at IS NULL AND e.kind = 'STANDARD'
      AND (e.status <> 'DRAFT' OR att.exam_id IS NOT NULL)
      ${search} ${scale}`;
}

/** Câu có người trả lời trong kỳ; câu đã xóa vẫn hiện (đánh dấu deleted) vì còn số liệu bài làm */
function questionQuery(filter: QuestionUsageFilter, range: DashboardRange): Prisma.Sql {
  const skill = filter.skill ? Prisma.sql`AND q.skill = ${filter.skill}::skill` : Prisma.empty;
  const part = filter.part ? Prisma.sql`AND q.part = ${filter.part}` : Prisma.empty;

  return Prisma.sql`
    WITH ans AS (
      SELECT question_id,
        COUNT(*)::int AS answered,
        (COUNT(*) FILTER (WHERE is_correct))::int AS correct,
        AVG(score_percent)::float AS open_average
      FROM (${answersInRange(range)}) x
      GROUP BY question_id
    )
    SELECT
      q.id AS "questionId",
      q.code,
      q.skill::text AS skill,
      q.part::int AS part,
      q.type::text AS type,
      q.difficulty::text AS difficulty,
      q.status::text AS status,
      (q.deleted_at IS NOT NULL) AS deleted,
      left(regexp_replace(q.content, '[[:space:]]+', ' ', 'g'), 160) AS excerpt,
      t.name AS "topicName",
      ans.answered,
      ans.correct,
      (CASE WHEN q.type IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE')
        THEN ans.correct::float * 100 / ans.answered
        ELSE ans.open_average END)::float AS "scorePercent"
    FROM ans
    JOIN questions q ON q.id = ans.question_id
    JOIN topics t ON t.id = q.topic_id
    WHERE TRUE ${skill} ${part}`;
}

function toExamRow(row: RawExamRow & { completionRate: number | null }): ExamUsageRow {
  return {
    examId: row.examId,
    title: row.title,
    authorName: row.authorName,
    scoringScale: row.scoringScale,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    questionCount: row.questionCount,
    started: row.started,
    submitted: row.submitted,
    students: row.students,
    completionRate: round1OrNull(row.completionRate),
    averageScore: round1OrNull(row.averageScore),
    averageMinutes: roundOrNull(row.averageMinutes),
  };
}

import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { Skill } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { resolveRange } from '../admin-dashboard/dashboard-range.js';
import type { DashboardRangeDto } from '../admin-dashboard/dto/dashboard-query.dto.js';
import { agreementRow } from '../assessments/teacher-assessments.service.js';
import { percentOf } from '../progress/progress-stats.js';
import type {
  AiContentReport,
  AiExplanationPart,
  AiGradingPart,
  AiGradingStats,
} from './admin-reports.types.js';
import { byPartOrder, inRange, round1OrNull } from './report-utils.js';

interface GradingCounts {
  skill: Skill;
  part: number;
  assessed: number;
  done: number;
  failed: number;
  pending: number;
  regrades: number;
  reviewRequests: number;
  teacherGraded: number;
  aiMeanPercent: number | null;
}

interface ScorePair {
  skill: Skill;
  part: number;
  aiScore: number;
  teacherScore: number;
  maxScore: number;
}

/**
 * Báo cáo hiệu quả nội dung do AI tạo (SPRINT-70). Lượt gọi, token, chi phí đã có ở trang Thống kê
 * AI; ở đây đo chất lượng: giải thích phủ được bao nhiêu câu, AI chấm Speaking/Writing có ổn định
 * không, lệch bao nhiêu so với giáo viên.
 * Chấm SW tính theo câu AI nhận chấm trong kỳ (phiếu AI tạo lúc nộp bài). Độ lệch chỉ dùng cặp điểm
 * chấm đối chiếu (giáo viên chấm khi chưa thấy điểm AI) để mẫu không bị kéo theo điểm AI
 */
@Injectable()
export class AiContentReportService {
  constructor(private readonly prisma: PrismaService) {}

  async report(query: DashboardRangeDto): Promise<AiContentReport> {
    const range = resolveRange(query, new Date());
    const aiCreatedInRange = inRange(Prisma.sql`ai.created_at`, range);

    const [grading, pairs, explanations] = await Promise.all([
      this.prisma.$queryRaw<GradingCounts[]>`
        SELECT s.skill::text AS skill, s.part::int AS part,
          COUNT(*)::int AS assessed,
          (COUNT(*) FILTER (WHERE ai.status = 'DONE'))::int AS done,
          (COUNT(*) FILTER (WHERE ai.status = 'FAILED'))::int AS failed,
          (COUNT(*) FILTER (WHERE ai.status = 'PENDING'))::int AS pending,
          COALESCE(SUM(ai.regrade_count), 0)::int AS regrades,
          (COUNT(*) FILTER (WHERE aa.review_requested_at IS NOT NULL))::int AS "reviewRequests",
          (COUNT(t.id) FILTER (WHERE t.status = 'DONE'))::int AS "teacherGraded",
          (AVG(ai.score / NULLIF(ai.max_score, 0) * 100) FILTER (WHERE ai.status = 'DONE'))::float AS "aiMeanPercent"
        FROM answer_assessments ai
        JOIN attempt_answers aa ON aa.id = ai.attempt_answer_id
        JOIN exam_questions eq ON eq.id = aa.exam_question_id
        JOIN exam_sections s ON s.id = eq.section_id
        LEFT JOIN answer_assessments t
          ON t.attempt_answer_id = ai.attempt_answer_id AND t.grader = 'TEACHER'
        WHERE ai.grader = 'AI' AND ${aiCreatedInRange}
        GROUP BY s.skill, s.part`,
      this.prisma.$queryRaw<ScorePair[]>`
        SELECT s.skill::text AS skill, s.part::int AS part,
          ai.score::float AS "aiScore",
          t.score::float AS "teacherScore",
          t.max_score::float AS "maxScore"
        FROM answer_assessments ai
        JOIN answer_assessments t
          ON t.attempt_answer_id = ai.attempt_answer_id
          AND t.grader = 'TEACHER' AND t.status = 'DONE' AND t.blind_review
        JOIN attempt_answers aa ON aa.id = ai.attempt_answer_id
        JOIN exam_questions eq ON eq.id = aa.exam_question_id
        JOIN exam_sections s ON s.id = eq.section_id
        WHERE ai.grader = 'AI' AND ai.status = 'DONE' AND ${aiCreatedInRange}
          AND ai.score IS NOT NULL AND t.score IS NOT NULL AND t.max_score > 0`,
      this.prisma.$queryRaw<Omit<AiExplanationPart, 'coverage'>[]>`
        SELECT q.skill::text AS skill, q.part::int AS part,
          COUNT(*)::int AS questions,
          COUNT(x.id)::int AS "withExplanation",
          (COUNT(x.id) FILTER (WHERE ${inRange(Prisma.sql`x.updated_at`, range)}))::int AS "generatedInRange"
        FROM questions q
        LEFT JOIN ai_explanations x ON x.question_id = q.id
        WHERE q.deleted_at IS NULL AND q.status = 'ACTIVE'
          AND q.type IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE')
        GROUP BY q.skill, q.part`,
    ]);

    const gradingByPart = grading
      .map((counts) =>
        toGradingPart(
          counts,
          pairs.filter((pair) => pair.skill === counts.skill && pair.part === counts.part),
        ),
      )
      .sort(byPartOrder);

    const explanationsByPart = explanations
      .map((row) => ({ ...row, coverage: percentOf(row.withExplanation, row.questions) }))
      .sort(byPartOrder);
    const explanationTotals = sumBy(explanations, [
      'questions',
      'withExplanation',
      'generatedInRange',
    ]);

    return {
      range: { from: range.from, to: range.to },
      generatedAt: new Date().toISOString(),
      summary: {
        explanation: {
          ...explanationTotals,
          coverage: percentOf(explanationTotals.withExplanation, explanationTotals.questions),
        },
        grading: gradingStats(totalCounts(grading), pairs),
      },
      gradingByPart,
      explanationsByPart,
    };
  }
}

type GradingTotals = Omit<GradingCounts, 'skill' | 'part'>;

function sumBy<T, K extends keyof T>(rows: T[], keys: K[]): Record<K, number> {
  const totals = Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
  for (const row of rows) for (const key of keys) totals[key] += Number(row[key]);
  return totals;
}

/** Cộng số liệu các Part; điểm TB của AI tính lại theo trọng số số câu chấm xong */
function totalCounts(rows: GradingCounts[]): GradingTotals {
  const totals = sumBy(rows, [
    'assessed',
    'done',
    'failed',
    'pending',
    'regrades',
    'reviewRequests',
    'teacherGraded',
  ]);
  const weighted = rows.reduce((sum, row) => sum + (row.aiMeanPercent ?? 0) * row.done, 0);
  return { ...totals, aiMeanPercent: totals.done ? weighted / totals.done : null };
}

function gradingStats(counts: GradingTotals, pairs: ScorePair[]): AiGradingStats {
  const agreement = pairs.length ? agreementRow(pairs) : null;
  return {
    assessed: counts.assessed,
    done: counts.done,
    failed: counts.failed,
    pending: counts.pending,
    failureRate: percentOf(counts.failed, counts.done + counts.failed),
    regrades: counts.regrades,
    reviewRequests: counts.reviewRequests,
    teacherGraded: counts.teacherGraded,
    aiMeanPercent: round1OrNull(counts.aiMeanPercent),
    blindPairs: pairs.length,
    maePercent: agreement?.maePercent ?? null,
    biasPercent: agreement?.biasPercent ?? null,
    exactRate: agreement?.exactRate ?? null,
    withinOneRate: agreement?.withinOneRate ?? null,
    teacherMeanPercent: agreement?.teacherMeanPercent ?? null,
    pairAiMeanPercent: agreement?.aiMeanPercent ?? null,
  };
}

function toGradingPart(counts: GradingCounts, pairs: ScorePair[]): AiGradingPart {
  const { skill, part, ...rest } = counts;
  return { skill, part, ...gradingStats(rest, pairs) };
}

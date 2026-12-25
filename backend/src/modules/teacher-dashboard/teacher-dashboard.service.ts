import { Injectable } from '@nestjs/common';
import { PermissionModule } from '../../common/constants/permissions.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { Prisma } from '../../generated/prisma/client.js';
import { ExamKind, ExamStatus, PermissionAction, Skill } from '../../generated/prisma/enums.js';
import { PermissionsService } from '../../infra/permissions/permissions.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import type { DashboardExamStats } from '../admin-dashboard/admin-dashboard.types.js';
import { DASHBOARD_CACHE_TTL_SECONDS, resolveRange } from '../admin-dashboard/dashboard-range.js';
import type { DashboardRange } from '../admin-dashboard/dashboard-range.js';
import type { DashboardRangeDto } from '../admin-dashboard/dto/dashboard-query.dto.js';
import { inRange, round1, SUBMITTED } from '../admin-reports/report-utils.js';
import { TeacherAssessmentsService } from '../assessments/teacher-assessments.service.js';
import { groupSizeOf, TOEIC_QUOTAS } from '../exams/exam-structure.js';
import { openSkillStats, percentOf, type OpenScopeRow } from '../progress/progress-stats.js';
import { findPartRule } from '../questions/toeic-parts.js';
import type {
  TeacherAttemptStats,
  TeacherBankPart,
  TeacherDashboardOverview,
  TeacherDashboardRefreshResult,
  TeacherSkillResult,
  TeacherWrongQuestion,
} from './teacher-dashboard.types.js';

/** Câu có ít lượt trả lời hơn mức này thì tỉ lệ sai chưa đủ tin cậy */
export const MIN_WRONG_ANSWERS = 5;
export const WRONG_QUESTION_LIMIT = 5;

const cachePrefix = (teacherId: string) => `teacher-dashboard:${teacherId}:`;

/** Số liệu theo kỳ: truy vấn nặng, giữ trong Redis riêng cho từng giáo viên */
interface RangeStats {
  generatedAt: string;
  attempts: TeacherAttemptStats;
  skills: TeacherSkillResult[];
  mostWrong: TeacherWrongQuestion[];
}

/** Đề do giáo viên soạn, chưa xóa; không tính bộ luyện tập AI (alias bảng exams là e) */
const myExam = (teacherId: string) =>
  Prisma.sql`e.author_id = ${teacherId}::uuid AND e.kind = 'STANDARD' AND e.deleted_at IS NULL`;

/** Mọi lượt câu của các bài nộp trong kỳ; LEFT JOIN câu trả lời để câu bỏ trống vẫn được tính */
const submittedQuestions = (teacherId: string, range: DashboardRange) => Prisma.sql`
  FROM exam_attempts a
  JOIN exams e ON e.id = a.exam_id
  JOIN exam_sections s ON s.exam_id = a.exam_id AND (a.section_id IS NULL OR s.id = a.section_id)
  JOIN exam_questions eq ON eq.section_id = s.id
  JOIN questions q ON q.id = eq.question_id
  LEFT JOIN attempt_answers aa ON aa.attempt_id = a.id AND aa.exam_question_id = eq.id
  WHERE ${myExam(teacherId)} AND a.status IN ${SUBMITTED}
    AND ${inRange(Prisma.sql`a.submitted_at`, range)}`;

/**
 * Trang Tổng quan của giáo viên. Đề, lượt làm bài, kết quả chỉ tính đề của chính giáo viên; ngân
 * hàng câu hỏi và hàng chờ chấm là phần dùng chung giữa các giáo viên. Số theo kỳ lưu tạm trong
 * Redis, số hiện tại (đề, ngân hàng, chờ chấm) luôn đọc từ DB
 */
@Injectable()
export class TeacherDashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly permissions: PermissionsService,
    private readonly assessments: TeacherAssessmentsService,
  ) {}

  async overview(user: AuthUser, query: DashboardRangeDto): Promise<TeacherDashboardOverview> {
    const range = resolveRange(query, new Date());
    const can = (module: PermissionModule) =>
      this.permissions.has(user.role, module, PermissionAction.VIEW);
    const [canExam, canQuestion, canGrading] = await Promise.all([
      can(PermissionModule.EXAM),
      can(PermissionModule.QUESTION),
      can(PermissionModule.GRADING),
    ]);

    // Cache giữ đủ số liệu, quyền áp sau: admin đổi ma trận quyền là có hiệu lực ngay
    const [stats, exams, bank, waiting] = await Promise.all([
      canExam || canQuestion ? this.rangeStats(user.id, range) : null,
      canExam ? this.examCounts(user.id) : null,
      canQuestion ? this.bankCoverage(user.id) : null,
      canGrading ? this.assessments.countWaiting(user) : null,
    ]);

    return {
      range: { from: range.from, to: range.to },
      generatedAt: stats?.generatedAt ?? new Date().toISOString(),
      exam: stats && exams ? { exams, attempts: stats.attempts, skills: stats.skills } : null,
      question: stats && bank ? { mostWrong: stats.mostWrong, bank } : null,
      grading: waiting === null ? null : { waiting },
    };
  }

  /** Xóa số liệu đã lưu của riêng giáo viên này, mọi kỳ xem */
  async refresh(user: AuthUser): Promise<TeacherDashboardRefreshResult> {
    const stream = this.redis.scanStream({ match: `${cachePrefix(user.id)}*`, count: 100 });
    for await (const keys of stream as AsyncIterable<string[]>) {
      if (keys.length > 0) await this.redis.del(...keys);
    }
    return { refreshedAt: new Date().toISOString() };
  }

  private async rangeStats(teacherId: string, range: DashboardRange): Promise<RangeStats> {
    const key = `${cachePrefix(teacherId)}${range.from}:${range.to}`;
    const hit = await this.redis.get(key);
    if (hit) return JSON.parse(hit) as RangeStats;

    const [attempts, skills, mostWrong] = await Promise.all([
      this.attemptStats(teacherId, range),
      this.skillResults(teacherId, range),
      this.mostWrong(teacherId, range),
    ]);
    const stats = { generatedAt: new Date().toISOString(), attempts, skills, mostWrong };
    await this.redis.set(key, JSON.stringify(stats), 'EX', DASHBOARD_CACHE_TTL_SECONDS);
    return stats;
  }

  private async examCounts(teacherId: string): Promise<DashboardExamStats> {
    const groups = await this.prisma.exam.groupBy({
      by: ['status'],
      where: { authorId: teacherId, kind: ExamKind.STANDARD, deletedAt: null },
      _count: { _all: true },
    });
    const count = (status: ExamStatus) =>
      groups.find((group) => group.status === status)?._count._all ?? 0;
    return {
      published: count(ExamStatus.PUBLISHED),
      draft: count(ExamStatus.DRAFT),
      unpublished: count(ExamStatus.UNPUBLISHED),
    };
  }

  private async attemptStats(
    teacherId: string,
    range: DashboardRange,
  ): Promise<TeacherAttemptStats> {
    const [row] = await this.prisma.$queryRaw<
      { started: number; completed: number; students: number }[]
    >`
      SELECT COUNT(*)::int AS started,
        (COUNT(*) FILTER (WHERE a.status IN ${SUBMITTED}))::int AS completed,
        COUNT(DISTINCT a.student_id)::int AS students
      FROM exam_attempts a
      JOIN exams e ON e.id = a.exam_id
      WHERE ${myExam(teacherId)} AND ${inRange(Prisma.sql`a.started_at`, range)}`;
    return { ...row, completionRate: percentOf(row.completed, row.started) };
  }

  /** Cách tính giống trang Tiến độ của học viên: bỏ trống 0 điểm, câu chờ chấm chưa tính */
  private async skillResults(
    teacherId: string,
    range: DashboardRange,
  ): Promise<TeacherSkillResult[]> {
    const source = submittedQuestions(teacherId, range);
    const [choice, open] = await Promise.all([
      this.prisma.$queryRaw<{ skill: Skill; total: number; correct: number }[]>`
        SELECT q.skill::text AS skill, COUNT(*)::int AS total,
          (COUNT(*) FILTER (WHERE aa.is_correct))::int AS correct
        ${source} AND q.type IN ('SINGLE_CHOICE', 'MULTIPLE_CHOICE')
        GROUP BY q.skill`,
      this.prisma.$queryRaw<OpenScopeRow[]>`
        SELECT t.skill, t.part, COUNT(*)::int AS total,
          (COUNT(*) FILTER (WHERE t.has_assessment AND t.score IS NULL))::int AS pending,
          COALESCE(SUM(t.score), 0)::float8 AS earned
        FROM (
          SELECT q.skill::text AS skill, q.part::int AS part,
            EXISTS (
              SELECT 1 FROM answer_assessments y WHERE y.attempt_answer_id = aa.id
            ) AS has_assessment,
            (SELECT x.score FROM answer_assessments x
              WHERE x.attempt_answer_id = aa.id AND x.status = 'DONE' AND x.score IS NOT NULL
              ORDER BY (x.grader = 'TEACHER') DESC
              LIMIT 1) AS score
          ${source} AND q.type IN ('WRITTEN_RESPONSE', 'SPOKEN_RESPONSE')
        ) t
        GROUP BY t.skill, t.part`,
    ]);

    const openStats = openSkillStats(open);
    return Object.values(Skill).map((skill) => {
      const closed = choice.find((row) => row.skill === skill);
      if (closed) {
        const percent = percentOf(closed.correct, closed.total);
        return { skill, percent, scored: closed.total, pending: 0 };
      }
      const stat = openStats.find((row) => row.skill === skill);
      return {
        skill,
        percent: stat?.percent ?? null,
        scored: stat?.scored ?? 0,
        pending: stat?.pending ?? 0,
      };
    });
  }

  private async mostWrong(
    teacherId: string,
    range: DashboardRange,
  ): Promise<TeacherWrongQuestion[]> {
    const rows = await this.prisma.$queryRaw<TeacherWrongQuestion[]>`
      WITH ans AS (
        SELECT q.id, COUNT(*)::int AS answered,
          (COUNT(*) FILTER (WHERE NOT aa.is_correct))::int AS wrong
        ${submittedQuestions(teacherId, range)}
          AND q.deleted_at IS NULL AND aa.is_correct IS NOT NULL
        GROUP BY q.id
      )
      SELECT q.id AS "questionId", q.code, q.skill::text AS skill, q.part::int AS part,
        left(regexp_replace(q.content, '[[:space:]]+', ' ', 'g'), 160) AS excerpt,
        t.name AS "topicName", ans.answered, ans.wrong,
        (ans.wrong::float8 * 100 / ans.answered) AS "wrongPercent"
      FROM ans
      JOIN questions q ON q.id = ans.id
      JOIN topics t ON t.id = q.topic_id
      WHERE ans.answered >= ${MIN_WRONG_ANSWERS} AND ans.wrong > 0
      ORDER BY "wrongPercent" DESC, ans.answered DESC, q.id
      LIMIT ${WRONG_QUESTION_LIMIT}`;
    return rows.map((row) => ({ ...row, wrongPercent: round1(row.wrongPercent) }));
  }

  /**
   * Số câu ghép đề được của từng Part, cùng điều kiện với rút đề tự động: câu đơn đang dùng; nhóm
   * đang dùng, mọi câu trong nhóm đang dùng và đúng số câu theo định dạng TOEIC
   */
  private async bankCoverage(teacherId: string): Promise<TeacherBankPart[]> {
    const [singles, groups] = await Promise.all([
      this.prisma.$queryRaw<{ skill: Skill; part: number; count: number; mine: number }[]>`
        SELECT skill::text AS skill, part::int AS part, COUNT(*)::int AS count,
          (COUNT(*) FILTER (WHERE author_id = ${teacherId}::uuid))::int AS mine
        FROM questions
        WHERE group_id IS NULL AND status = 'ACTIVE' AND deleted_at IS NULL
        GROUP BY skill, part`,
      this.prisma.$queryRaw<
        { skill: Skill; part: number; size: number; count: number; mine: number }[]
      >`
        SELECT t.skill, t.part, t.size, SUM(t.size)::int AS count, SUM(t.mine)::int AS mine
        FROM (
          SELECT g.skill::text AS skill, g.part::int AS part, COUNT(*)::int AS size,
            COUNT(*) FILTER (WHERE q.author_id = ${teacherId}::uuid) AS mine
          FROM question_groups g
          JOIN questions q ON q.group_id = g.id AND q.deleted_at IS NULL
          WHERE g.status = 'ACTIVE' AND g.deleted_at IS NULL
          GROUP BY g.id
          HAVING bool_and(q.status = 'ACTIVE')
        ) t
        GROUP BY t.skill, t.part, t.size`,
    ]);

    return TOEIC_QUOTAS.map(({ skill, part, count: required }) => {
      const size = groupSizeOf(skill, part);
      const rows =
        findPartRule(skill, part)?.group === 'required'
          ? groups.filter((row) => !size || (row.size >= size.min && row.size <= size.max))
          : singles;
      const matched = rows.filter((row) => row.skill === skill && row.part === part);
      return {
        skill,
        part,
        available: matched.reduce((sum, row) => sum + row.count, 0),
        mine: matched.reduce((sum, row) => sum + row.mine, 0),
        required,
      };
    });
  }
}

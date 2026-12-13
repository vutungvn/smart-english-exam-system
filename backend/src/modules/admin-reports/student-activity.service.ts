import { Injectable } from '@nestjs/common';
import type { WithMeta } from '../../common/types/api-response.js';
import { paginate } from '../../common/utils/pagination.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { UserStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { resolveRange } from '../admin-dashboard/dashboard-range.js';
import type { DashboardRange } from '../admin-dashboard/dashboard-range.js';
import type { DashboardTrendsQueryDto } from '../admin-dashboard/dto/dashboard-query.dto.js';
import type {
  StudentActivityPoint,
  StudentActivityReport,
  StudentActivityRow,
} from './admin-reports.types.js';
import type {
  StudentActivityFilterDto,
  StudentActivityQueryDto,
  StudentActivitySort,
} from './dto/report-query.dto.js';
import {
  containsPattern,
  fillPoints,
  inRange,
  limitSql,
  round1,
  roundOrNull,
  SUBMITTED,
  TRUNC_UNIT,
} from './report-utils.js';

const SORT_SQL: Record<StudentActivitySort, Prisma.Sql> = {
  'attempts:desc': Prisma.sql`attempts DESC`,
  'attempts:asc': Prisma.sql`attempts ASC`,
  'lastAttemptAt:desc': Prisma.sql`"lastAttemptAt" DESC NULLS LAST`,
  'lrAverage:desc': Prisma.sql`"lrAverage" DESC NULLS LAST`,
  'studyMinutes:desc': Prisma.sql`"studyMinutes" DESC`,
  'fullName:asc': Prisma.sql`"fullName" ASC`,
};

interface RawRow {
  userId: string;
  fullName: string;
  email: string;
  status: UserStatus;
  registeredAt: Date;
  lastLoginAt: Date | null;
  attempts: number;
  fullAttempts: number;
  partAttempts: number;
  exams: number;
  lrAverage: number | null;
  lrBest: number | null;
  speakingAverage: number | null;
  writingAverage: number | null;
  studyMinutes: number;
  lastAttemptAt: Date | null;
}

/**
 * Báo cáo hoạt động học viên (SPRINT-70): ai làm bài, làm bao nhiêu, điểm ra sao trong kỳ.
 * Chỉ tính lượt đã nộp, theo thời điểm nộp (giờ Việt Nam)
 */
@Injectable()
export class StudentActivityReportService {
  constructor(private readonly prisma: PrismaService) {}

  async report(query: DashboardTrendsQueryDto): Promise<StudentActivityReport> {
    const range = resolveRange(query, new Date());
    const unit = query.granularity;
    const submittedInRange = inRange(Prisma.sql`a.submitted_at`, range);

    const [[students], [attempts], points] = await Promise.all([
      this.prisma.$queryRaw<
        { totalStudents: number; newStudents: number; loggedInStudents: number }[]
      >`
        SELECT
          COUNT(*)::int AS "totalStudents",
          COUNT(*) FILTER (WHERE ${inRange(Prisma.sql`u.created_at`, range)})::int AS "newStudents",
          (SELECT COUNT(DISTINCT l.user_id)
             FROM login_histories l
             JOIN users lu ON lu.id = l.user_id
             JOIN roles lr ON lr.id = lu.role_id AND lr.code = 'STUDENT'
            WHERE l.success AND ${inRange(Prisma.sql`l.created_at`, range)})::int AS "loggedInStudents"
        FROM users u
        JOIN roles r ON r.id = u.role_id AND r.code = 'STUDENT'`,
      this.prisma.$queryRaw<
        {
          activeStudents: number;
          submittedAttempts: number;
          studyMinutes: number;
          lrAverage: number | null;
        }[]
      >`
        SELECT
          COUNT(DISTINCT a.student_id)::int AS "activeStudents",
          COUNT(*)::int AS "submittedAttempts",
          (COALESCE(SUM(EXTRACT(EPOCH FROM (a.submitted_at - a.started_at))), 0) / 60)::float AS "studyMinutes",
          (AVG(a.scaled_score) FILTER (WHERE a.mode = 'FULL' AND e.scoring_scale = 'TOEIC_990'))::float AS "lrAverage"
        FROM exam_attempts a
        JOIN exams e ON e.id = a.exam_id
        WHERE a.status IN ${SUBMITTED} AND ${submittedInRange}`,
      this.prisma.$queryRaw<StudentActivityPoint[]>`
        SELECT
          to_char(date_trunc(${TRUNC_UNIT[unit]}, a.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh'), 'YYYY-MM-DD') AS bucket,
          COUNT(*)::int AS attempts,
          COUNT(DISTINCT a.student_id)::int AS "activeStudents"
        FROM exam_attempts a
        WHERE a.status IN ${SUBMITTED} AND ${submittedInRange}
        GROUP BY 1`,
    ]);

    return {
      range: { from: range.from, to: range.to },
      granularity: unit,
      generatedAt: new Date().toISOString(),
      summary: {
        ...students,
        activeStudents: attempts.activeStudents,
        submittedAttempts: attempts.submittedAttempts,
        attemptsPerActiveStudent: attempts.activeStudents
          ? round1(attempts.submittedAttempts / attempts.activeStudents)
          : null,
        studyMinutes: Math.round(attempts.studyMinutes),
        lrAverage: roundOrNull(attempts.lrAverage),
      },
      points: fillPoints(range, unit, points, (bucket) => ({
        bucket,
        attempts: 0,
        activeStudents: 0,
      })),
    };
  }

  async list(query: StudentActivityQueryDto): Promise<WithMeta<StudentActivityRow[]>> {
    const range = resolveRange(query, new Date());
    const { rows, total } = await this.rows(query, range, query);
    return paginate(rows, total, query);
  }

  /** Bảng học viên theo bộ lọc; không truyền page thì lấy hết (xuất tệp) */
  async rows(
    filter: StudentActivityFilterDto,
    range: DashboardRange,
    page?: { page: number; limit: number },
  ): Promise<{ rows: StudentActivityRow[]; total: number }> {
    const base = baseQuery(filter, range);
    const [rows, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<RawRow[]>`
        ${base}
        ORDER BY ${SORT_SQL[filter.sort]}, "fullName" ASC, "userId" ASC
        ${limitSql(page)}`,
      this.prisma.$queryRaw<{ total: number }[]>`SELECT COUNT(*)::int AS total FROM (${base}) t`,
    ]);
    return { rows: rows.map(toRow), total };
  }

  /** Chỉ đếm số dòng (kiểm tra giới hạn trước khi xuất) */
  async count(filter: StudentActivityFilterDto, range: DashboardRange): Promise<number> {
    const [{ total }] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT COUNT(*)::int AS total FROM (${baseQuery(filter, range)}) t`;
    return total;
  }
}

/**
 * Mỗi học viên một dòng. Điểm LR: lượt làm cả đề TOEIC_990; Speaking/Writing: điểm quy đổi từng
 * kỹ năng (0–200) trong skill_scores của lượt làm cả đề TOEIC_SW, vì đề SW có thể chỉ có một kỹ năng
 */
function baseQuery(filter: StudentActivityFilterDto, range: DashboardRange): Prisma.Sql {
  const activity =
    filter.activity === 'active'
      ? Prisma.sql`AND st.student_id IS NOT NULL`
      : filter.activity === 'inactive'
        ? Prisma.sql`AND st.student_id IS NULL`
        : Prisma.empty;
  const search = filter.q
    ? Prisma.sql`AND (u.full_name ILIKE ${containsPattern(filter.q)} OR u.email ILIKE ${containsPattern(filter.q)})`
    : Prisma.empty;

  return Prisma.sql`
    WITH done AS (
      SELECT a.student_id, a.exam_id, a.mode, a.started_at, a.submitted_at, a.scaled_score,
             a.skill_scores, e.scoring_scale
      FROM exam_attempts a
      JOIN exams e ON e.id = a.exam_id
      WHERE a.status IN ${SUBMITTED} AND ${inRange(Prisma.sql`a.submitted_at`, range)}
    ),
    st AS (
      SELECT student_id,
        COUNT(*)::int AS attempts,
        (COUNT(*) FILTER (WHERE mode = 'FULL'))::int AS full_attempts,
        (COUNT(*) FILTER (WHERE mode = 'PART'))::int AS part_attempts,
        COUNT(DISTINCT exam_id)::int AS exams,
        (AVG(scaled_score) FILTER (WHERE mode = 'FULL' AND scoring_scale = 'TOEIC_990'))::float AS lr_average,
        (MAX(scaled_score) FILTER (WHERE mode = 'FULL' AND scoring_scale = 'TOEIC_990'))::float AS lr_best,
        (SUM(EXTRACT(EPOCH FROM (submitted_at - started_at))) / 60)::float AS study_minutes,
        MAX(submitted_at) AS last_attempt_at
      FROM done
      GROUP BY student_id
    ),
    sw AS (
      SELECT d.student_id,
        (AVG((s.value ->> 'scaled')::numeric) FILTER (WHERE s.value ->> 'skill' = 'SPEAKING'))::float AS speaking_average,
        (AVG((s.value ->> 'scaled')::numeric) FILTER (WHERE s.value ->> 'skill' = 'WRITING'))::float AS writing_average
      FROM done d
      CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(d.skill_scores) = 'array' THEN d.skill_scores ELSE '[]'::jsonb END
      ) AS s(value)
      WHERE d.mode = 'FULL' AND d.scoring_scale = 'TOEIC_SW' AND s.value ->> 'scaled' IS NOT NULL
      GROUP BY d.student_id
    )
    SELECT
      u.id AS "userId",
      u.full_name AS "fullName",
      u.email,
      u.status::text AS status,
      u.created_at AS "registeredAt",
      u.last_login_at AS "lastLoginAt",
      COALESCE(st.attempts, 0) AS attempts,
      COALESCE(st.full_attempts, 0) AS "fullAttempts",
      COALESCE(st.part_attempts, 0) AS "partAttempts",
      COALESCE(st.exams, 0) AS exams,
      st.lr_average AS "lrAverage",
      st.lr_best AS "lrBest",
      sw.speaking_average AS "speakingAverage",
      sw.writing_average AS "writingAverage",
      COALESCE(st.study_minutes, 0)::float AS "studyMinutes",
      st.last_attempt_at AS "lastAttemptAt"
    FROM users u
    JOIN roles r ON r.id = u.role_id AND r.code = 'STUDENT'
    LEFT JOIN st ON st.student_id = u.id
    LEFT JOIN sw ON sw.student_id = u.id
    WHERE TRUE ${activity} ${search}`;
}

function toRow(row: RawRow): StudentActivityRow {
  return {
    userId: row.userId,
    fullName: row.fullName,
    email: row.email,
    status: row.status,
    registeredAt: row.registeredAt.toISOString(),
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    attempts: row.attempts,
    fullAttempts: row.fullAttempts,
    partAttempts: row.partAttempts,
    exams: row.exams,
    lrAverage: roundOrNull(row.lrAverage),
    lrBest: roundOrNull(row.lrBest),
    speakingAverage: roundOrNull(row.speakingAverage),
    writingAverage: roundOrNull(row.writingAverage),
    studyMinutes: Math.round(row.studyMinutes),
    lastAttemptAt: row.lastAttemptAt?.toISOString() ?? null,
  };
}

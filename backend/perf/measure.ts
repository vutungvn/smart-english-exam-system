// Chạy: npm run perf:measure (perf:serve phải đang chạy). Gọi lần lượt các API đọc nặng nhất với dữ
// liệu lớn, in thời gian phản hồi. Lần đầu là lúc chưa có cache; các lần sau tính trung vị và p95
import { JwtService } from '@nestjs/jwt';
import pg from 'pg';
import { loadPerfEnv, PERF_JWT_SECRET, PERF_PORT } from './perf-env.js';

const REPEATS = Number(process.argv[2] ?? 10);
const TARGET_MS = 200;
const BASE = `http://localhost:${PERF_PORT}/api/v1`;

const db = new pg.Client({ connectionString: loadPerfEnv().databaseUrl });
await db.connect();
const one = async (sql: string, values: unknown[] = []): Promise<string> => {
  const { rows } = await db.query<{ id: string }>(sql, values);
  if (!rows[0]) throw new Error(`Không có dữ liệu cho: ${sql}`);
  return rows[0].id;
};

// Học viên làm nhiều bài nhất: trường hợp nặng nhất của lịch sử và phân tích năng lực
const student = await one(
  'SELECT student_id AS id FROM exam_attempts GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1',
);
const teacher = await one(
  'SELECT author_id AS id FROM exams GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1',
);
const admin = await one(
  "SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.code = 'ADMIN' LIMIT 1",
);
const attemptOf = (kind: string) =>
  one(
    `SELECT a.id FROM exam_attempts a JOIN exams e ON e.id = a.exam_id
     WHERE a.student_id = $1 AND a.mode = 'FULL' AND a.status = 'GRADED' AND e.scoring_scale = $2::scoring_scale
     ORDER BY a.started_at DESC LIMIT 1`,
    [student, kind],
  );
const lrAttempt = await attemptOf('TOEIC_990');
const swAttempt = await attemptOf('TOEIC_SW');
const teacherExam = await one(
  "SELECT id FROM exams WHERE author_id = $1 AND scoring_scale = 'TOEIC_990' LIMIT 1",
  [teacher],
);
const subject = await one("SELECT id FROM subjects WHERE code = 'TOEIC'");
await db.end();

const jwt = new JwtService({ secret: PERF_JWT_SECRET, signOptions: { expiresIn: 600 } });
const tokens = {
  STUDENT: jwt.sign({ sub: student, role: 'STUDENT' }),
  TEACHER: jwt.sign({ sub: teacher, role: 'TEACHER' }),
  ADMIN: jwt.sign({ sub: admin, role: 'ADMIN' }),
};

// Kỳ báo cáo dài: đọc gần như toàn bộ câu trả lời
const halfYearAgo = new Date(Date.now() - 180 * 86_400_000).toISOString().slice(0, 10);

const ROUTES: [keyof typeof tokens, string][] = [
  ['STUDENT', '/exams'],
  ['STUDENT', '/exams?q=TOEIC'],
  ['STUDENT', '/me/attempts'],
  ['STUDENT', '/me/attempts/in-progress'],
  ['STUDENT', `/attempts/${lrAttempt}`],
  ['STUDENT', `/attempts/${lrAttempt}/review`],
  ['STUDENT', `/attempts/${swAttempt}/review`],
  ['STUDENT', '/me/progress/score-trend'],
  ['STUDENT', '/me/progress/skills'],
  ['STUDENT', '/me/progress/ability-stats'],
  ['STUDENT', '/ai/recommendations'],
  ['STUDENT', '/me/notifications'],
  ['TEACHER', '/teacher/dashboard/overview'],
  ['TEACHER', '/teacher/questions'],
  ['TEACHER', '/teacher/questions?q=contract'],
  ['TEACHER', '/teacher/questions?q=zzzz'],
  ['TEACHER', '/teacher/question-groups'],
  ['TEACHER', '/teacher/exams'],
  ['TEACHER', `/teacher/exams/${teacherExam}`],
  ['TEACHER', `/teacher/exams/${teacherExam}/preview`],
  ['TEACHER', `/teacher/exams/${teacherExam}/validation`],
  ['TEACHER', '/teacher/assessments'],
  ['TEACHER', '/teacher/assessments/agreement'],
  ['TEACHER', '/teacher/assessments/calibration/next'],
  ['ADMIN', '/admin/dashboard/overview'],
  ['ADMIN', '/admin/dashboard/trends'],
  ['ADMIN', '/admin/users'],
  ['ADMIN', '/admin/users?q=perf77'],
  ['ADMIN', '/admin/audit-logs'],
  ['ADMIN', '/admin/audit-logs?q=perf'],
  ['ADMIN', '/admin/audit-logs/filters'],
  ['ADMIN', '/admin/reports/student-activity'],
  ['ADMIN', '/admin/reports/student-activity/students'],
  ['ADMIN', '/admin/reports/content-usage'],
  ['ADMIN', '/admin/reports/content-usage/exams'],
  ['ADMIN', '/admin/reports/content-usage/questions'],
  ['ADMIN', `/admin/reports/content-usage?from=${halfYearAgo}`],
  ['ADMIN', `/admin/reports/content-usage/questions?from=${halfYearAgo}`],
  ['ADMIN', '/admin/reports/ai-content'],
  ['ADMIN', '/admin/ai/usage'],
  ['ADMIN', '/admin/ai/today'],
  ['ADMIN', `/admin/subjects/${subject}/topics`],
];

const call = async (role: keyof typeof tokens, path: string) => {
  const started = performance.now();
  const response = await fetch(BASE + path, {
    headers: { Authorization: `Bearer ${tokens[role]}` },
  });
  const size = (await response.arrayBuffer()).byteLength;
  return { ms: performance.now() - started, status: response.status, size };
};
const at = (sorted: number[], ratio: number) =>
  Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))] ?? 0);

const report = [];
for (const [role, path] of ROUTES) {
  const first = await call(role, path);
  const times: number[] = [];
  for (let i = 0; i < REPEATS; i++) times.push((await call(role, path)).ms);
  times.sort((a, b) => a - b);
  const p95 = at(times, 0.95);
  report.push({
    API: path.replace(/[0-9a-f-]{36}/, ':id'),
    HTTP: first.status,
    KB: Math.round(first.size / 1024),
    'Lần đầu (ms)': Math.round(first.ms),
    'Trung vị (ms)': at(times, 0.5),
    'p95 (ms)': p95,
    '': Math.max(first.ms, p95) > TARGET_MS ? `> ${TARGET_MS}` : '',
  });
}
console.table(report);

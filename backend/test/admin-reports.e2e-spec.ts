import type { INestApplication } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { Response } from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RoleCode } from '../src/common/constants/roles.js';
import {
  AssessmentStatus,
  AttemptMode,
  AttemptStatus,
  Grader,
} from '../src/generated/prisma/enums.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import type { AuditLogDetail } from '../src/modules/admin-audit-logs/admin-audit-logs.types.js';
import type {
  AiContentReport,
  ContentUsageReport,
  ExamUsageRow,
  QuestionUsageRow,
  StudentActivityReport,
  StudentActivityRow,
} from '../src/modules/admin-reports/admin-reports.types.js';
import {
  api,
  createAdmin,
  createExam,
  createTestApp,
  createUser,
  createWritingExam,
  data,
  errorOf,
  login,
  type ExamFixture,
  type WritingExamFixture,
} from './e2e/helpers.js';

interface Page<T> {
  data: T[];
  meta: { total: number; totalPages: number };
}

const page = <T>(res: Response): Page<T> => res.body as Page<T>;

function binaryParser(res: Response, callback: (err: Error | null, body: Buffer) => void): void {
  const stream = res as unknown as NodeJS.ReadableStream;
  const chunks: Buffer[] = [];
  stream.on('data', (chunk: Buffer) => chunks.push(chunk));
  stream.on('end', () => callback(null, Buffer.concat(chunks)));
}

const MINUTE = 60_000;

describe('Báo cáo /admin/reports (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: ReturnType<typeof api>;
  let adminId: string;
  let studentApi: ReturnType<typeof api>;
  let teacherApi: ReturnType<typeof api>;

  let student: { id: string; email: string };
  let teacherId: string;
  let lrExam: ExamFixture;
  let lrTitle: string;
  let writingExam: WritingExamFixture;
  let aiBefore: AiContentReport;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    const adminUser = await createAdmin(prisma);
    adminId = adminUser.id;
    admin = api(app, await login(app, adminUser.email));
    studentApi = api(app, await login(app, (await createUser(prisma, RoleCode.STUDENT)).email));
    const teacher = await createUser(prisma, RoleCode.TEACHER);
    teacherId = teacher.id;
    teacherApi = api(app, await login(app, teacher.email));

    // Số liệu AI trước khi tạo dữ liệu (DB e2e dùng chung giữa các file: so mức tăng)
    aiBefore = data<AiContentReport>(await admin.get('/admin/reports/ai-content'));

    student = await createUser(prisma, RoleCode.STUDENT);
    lrExam = await createExam(prisma, teacherId);
    lrTitle = (await prisma.exam.findUniqueOrThrow({ where: { id: lrExam.examId } })).title;
    writingExam = await createWritingExam(prisma, teacherId);

    const now = Date.now();
    // Đề % làm cả đề: đúng câu 1, sai câu 2, bỏ trống câu 3; làm 5 phút
    const graded = await prisma.examAttempt.create({
      data: {
        studentId: student.id,
        examId: lrExam.examId,
        mode: AttemptMode.FULL,
        status: AttemptStatus.GRADED,
        startedAt: new Date(now - 10 * MINUTE),
        submittedAt: new Date(now - 5 * MINUTE),
        scaledScore: 33.33,
      },
    });
    const [q1, q2] = lrExam.questions;
    await prisma.attemptAnswer.createMany({
      data: [
        {
          attemptId: graded.id,
          examQuestionId: q1.examQuestionId,
          selectedOptionId: q1.correctOptionId,
          isCorrect: true,
          answeredAt: new Date(now - 8 * MINUTE),
        },
        {
          attemptId: graded.id,
          examQuestionId: q2.examQuestionId,
          selectedOptionId: q2.wrongOptionId,
          isCorrect: false,
          answeredAt: new Date(now - 7 * MINUTE),
        },
      ],
    });
    // Lượt hủy: tính vào lượt bắt đầu của đề, không tính vào hoạt động học viên
    await prisma.examAttempt.create({
      data: {
        studentId: student.id,
        examId: lrExam.examId,
        mode: AttemptMode.FULL,
        status: AttemptStatus.CANCELLED,
        startedAt: new Date(now - 4 * MINUTE),
      },
    });

    // Đề Writing làm cả đề: Writing 150/200; câu Part 2 AI chấm 3/4, giáo viên chấm đối chiếu 4/4
    const writing = await prisma.examAttempt.create({
      data: {
        studentId: student.id,
        examId: writingExam.examId,
        mode: AttemptMode.FULL,
        status: AttemptStatus.GRADED,
        startedAt: new Date(now - 20 * MINUTE),
        submittedAt: new Date(now - 15 * MINUTE),
        scaledScore: 150,
        skillScores: [{ skill: 'WRITING', scaled: 150 }],
      },
    });
    const answer = await prisma.attemptAnswer.create({
      data: {
        attemptId: writing.id,
        examQuestionId: writingExam.writingIds[1],
        textAnswer: 'Dear Sir, ...',
        answeredAt: new Date(now - 16 * MINUTE),
      },
    });
    await prisma.answerAssessment.createMany({
      data: [
        {
          attemptAnswerId: answer.id,
          grader: Grader.AI,
          status: AssessmentStatus.DONE,
          score: 3,
          maxScore: 4,
          gradedAt: new Date(),
          regradeCount: 1,
        },
        {
          attemptAnswerId: answer.id,
          grader: Grader.TEACHER,
          status: AssessmentStatus.DONE,
          score: 4,
          maxScore: 4,
          gradedAt: new Date(),
          reviewedBy: teacherId,
          blindReview: true,
        },
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('chỉ admin được xem và xuất báo cáo', async () => {
    for (const caller of [studentApi, teacherApi]) {
      expect((await caller.get('/admin/reports/student-activity')).status).toBe(403);
      expect((await caller.get('/admin/reports/content-usage/exams')).status).toBe(403);
      expect((await caller.get('/admin/reports/ai-content')).status).toBe(403);
      expect((await caller.post('/admin/reports/ai-content/export')).status).toBe(403);
      expect((await caller.post('/admin/users/export')).status).toBe(403);
    }
  });

  it('kỳ không hợp lệ → 400', async () => {
    const reversed = await admin.get('/admin/reports/content-usage?from=2026-11-10&to=2026-11-01');
    expect(errorOf(reversed).code).toBe('BAD_REQUEST');
    const tooLong = await admin.get(
      '/admin/reports/student-activity/students?from=2025-01-01&to=2026-11-01',
    );
    expect(tooLong.status).toBe(400);
    const badSort = await admin.get('/admin/reports/content-usage/questions?sort=random');
    expect(errorOf(badSort).code).toBe('VALIDATION_ERROR');
  });

  describe('hoạt động học viên', () => {
    it('tổng quan: đủ 30 mốc mặc định, có học viên nộp bài', async () => {
      const report = data<StudentActivityReport>(
        await admin.get('/admin/reports/student-activity'),
      );
      expect(report.points).toHaveLength(30);
      expect(report.summary.activeStudents).toBeGreaterThanOrEqual(1);
      expect(report.summary.submittedAttempts).toBeGreaterThanOrEqual(2);
      expect(report.points.at(-1)?.attempts).toBeGreaterThanOrEqual(2);
    });

    it('bảng học viên: lượt nộp, số đề, điểm Writing, thời gian; lượt hủy không tính', async () => {
      const res = await admin.get(`/admin/reports/student-activity/students?q=${student.email}`);
      expect(res.status).toBe(200);
      const { data: rows, meta } = page<StudentActivityRow>(res);
      expect(meta.total).toBe(1);
      expect(rows[0]).toMatchObject({
        userId: student.id,
        email: student.email,
        attempts: 2,
        fullAttempts: 2,
        partAttempts: 0,
        exams: 2,
        lrAverage: null,
        writingAverage: 150,
        speakingAverage: null,
        studyMinutes: 10,
      });

      const inactive = await admin.get(
        `/admin/reports/student-activity/students?q=${student.email}&activity=inactive`,
      );
      expect(page<StudentActivityRow>(inactive).meta.total).toBe(0);
    });
  });

  describe('sử dụng nội dung', () => {
    it('bảng đề: lượt bắt đầu tính cả lượt hủy, tỉ lệ nộp 50%', async () => {
      const res = await admin.get(`/admin/reports/content-usage/exams?q=${lrTitle}`);
      const { data: rows } = page<ExamUsageRow>(res);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        examId: lrExam.examId,
        questionCount: 3,
        started: 2,
        submitted: 1,
        students: 1,
        completionRate: 50,
        averageScore: 33.3,
        averageMinutes: 5,
      });
    });

    it('bảng câu: câu đúng 100%, câu sai 0%, câu bỏ trống không có', async () => {
      const found: QuestionUsageRow[] = [];
      const questionIds = await prisma.examQuestion.findMany({
        where: { id: { in: lrExam.questions.map((q) => q.examQuestionId) } },
        select: { id: true, questionId: true },
      });
      const idOf = (examQuestionId: string) =>
        questionIds.find((item) => item.id === examQuestionId)?.questionId;
      const wanted = new Set(lrExam.questions.map((q) => idOf(q.examQuestionId)));

      // DB dùng chung: duyệt các trang câu Reading P5 để tìm câu của đề này
      for (let current = 1; ; current++) {
        const res = await admin.get(
          `/admin/reports/content-usage/questions?skill=READING&part=5&limit=100&page=${current}`,
        );
        const { data: rows, meta } = page<QuestionUsageRow>(res);
        found.push(...rows.filter((row) => wanted.has(row.questionId)));
        if (current >= meta.totalPages) break;
      }

      expect(found).toHaveLength(2);
      const byId = new Map(found.map((row) => [row.questionId, row]));
      expect(byId.get(idOf(lrExam.questions[0].examQuestionId) ?? '')).toMatchObject({
        answered: 1,
        correct: 1,
        scorePercent: 100,
      });
      expect(byId.get(idOf(lrExam.questions[1].examQuestionId) ?? '')?.scorePercent).toBe(0);
    });

    it('tổng quan: top đề có đề vừa làm, tỉ lệ theo Part theo thứ tự chuẩn', async () => {
      const report = data<ContentUsageReport>(await admin.get('/admin/reports/content-usage'));
      expect(report.summary.startedAttempts).toBeGreaterThanOrEqual(3);
      expect(report.summary.answeredQuestions).toBeGreaterThanOrEqual(3);
      const parts = report.byPart.map((row) => `${row.skill}-${row.part}`);
      expect(parts).toContain('READING-5');
      expect(parts).toContain('WRITING-2');
      expect(parts.indexOf('READING-5')).toBeLessThan(parts.indexOf('WRITING-2'));
    });
  });

  describe('nội dung AI', () => {
    it('chấm Writing Part 2: tăng 1 câu, 1 cặp đối chiếu lệch 25% thang', async () => {
      const report = data<AiContentReport>(await admin.get('/admin/reports/ai-content'));
      const grading = report.summary.grading;
      expect(grading.assessed).toBe(aiBefore.summary.grading.assessed + 1);
      expect(grading.done).toBe(aiBefore.summary.grading.done + 1);
      expect(grading.teacherGraded).toBe(aiBefore.summary.grading.teacherGraded + 1);
      expect(grading.blindPairs).toBe(aiBefore.summary.grading.blindPairs + 1);
      expect(grading.regrades).toBe(aiBefore.summary.grading.regrades + 1);

      const w2 = report.gradingByPart.find((row) => row.skill === 'WRITING' && row.part === 2);
      expect(w2?.blindPairs).toBeGreaterThanOrEqual(1);
      expect(w2?.maePercent).not.toBeNull();

      // Câu trắc nghiệm ACTIVE vừa tạo: chưa có giải thích AI
      expect(report.summary.explanation.questions).toBeGreaterThanOrEqual(
        aiBefore.summary.explanation.questions + 3,
      );
    });
  });

  describe('xuất tệp', () => {
    it('CSV học viên: đúng bộ lọc, có email; ghi nhật ký report.export', async () => {
      const res = await admin.post('/admin/reports/student-activity/export', {
        format: 'csv',
        q: student.email,
      });
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toMatch(
        /attachment; filename="bao-cao-hoat-dong-hoc-vien-\d{8}-\d{8}\.csv"/,
      );
      const lines = res.text.trimEnd().split('\r\n');
      expect(lines).toHaveLength(2);
      expect(lines[1]).toContain(student.email);

      const logs = await admin.get(`/admin/audit-logs?action=report.export&actorId=${adminId}`);
      const [latest] = page<{ id: string }>(logs).data;
      const detail = data<AuditLogDetail>(await admin.get(`/admin/audit-logs/${latest.id}`));
      expect(detail.meta).toMatchObject({
        report: 'student-activity',
        format: 'csv',
        rows: 1,
        filters: { q: student.email },
      });
    });

    it('Excel nội dung: 4 sheet; CSV chọn bảng câu hỏi', async () => {
      const xlsx = await admin
        .post('/admin/reports/content-usage/export', { q: lrTitle })
        .buffer(true)
        .parse(binaryParser);
      expect(xlsx.status).toBe(200);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(xlsx.body as ArrayBuffer);
      expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
        'Tóm tắt',
        'Đề thi',
        'Câu hỏi',
        'Theo Part',
      ]);
      const exams = workbook.getWorksheet('Đề thi');
      expect(exams?.rowCount).toBe(2);
      expect(exams?.getCell('A2').value).toBe(lrTitle);

      const csv = await admin.post('/admin/reports/content-usage/export', {
        format: 'csv',
        table: 'questions',
        skill: 'WRITING',
      });
      expect(csv.status).toBe(200);
      expect(csv.text.split('\r\n')[0]).toContain('Mã câu,Part,Chủ đề');
      expect(csv.text).toContain('Writing P2');
    });

    it('Excel nội dung AI đọc lại được; định dạng lạ → 400', async () => {
      const xlsx = await admin
        .post('/admin/reports/ai-content/export', {})
        .buffer(true)
        .parse(binaryParser);
      expect(xlsx.status).toBe(200);
      expect(xlsx.headers['content-type']).toContain('spreadsheetml');

      const pdf = await admin.post('/admin/reports/ai-content/export', { format: 'pdf' });
      expect(errorOf(pdf).code).toBe('VALIDATION_ERROR');
    });

    it('xuất danh sách người dùng theo bộ lọc, ghi nhật ký user.export', async () => {
      const res = await admin.post('/admin/users/export', { format: 'csv', q: student.email });
      expect(res.status).toBe(200);
      expect(res.headers['content-disposition']).toMatch(/nguoi-dung-\d{8}-\d{4}\.csv/);
      const lines = res.text.trimEnd().split('\r\n');
      expect(lines[0].slice(1)).toBe(
        'Họ tên,Email,Vai trò,Trạng thái,Xác minh email,Ngày tạo,Đăng nhập gần nhất',
      );
      expect(lines).toHaveLength(2);
      expect(lines[1]).toContain(`${student.email},Học viên,Hoạt động,Đã xác minh`);

      const logs = await admin.get(`/admin/audit-logs?action=user.export&actorId=${adminId}`);
      expect(page(logs).meta.total).toBe(1);
    });
  });
});

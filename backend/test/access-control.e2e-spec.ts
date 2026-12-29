import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Express } from 'express';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RoleCode } from '../src/common/constants/roles.js';
import type { Env } from '../src/config/env.schema.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import type { AttemptDetail } from '../src/modules/attempts/attempts.types.js';
import {
  api,
  createAdmin,
  createExam,
  createTestApp,
  createUser,
  data,
  errorOf,
  login,
  type ExamFixture,
} from './e2e/helpers.js';

// Phân quyền toàn hệ thống (SPRINT-79). Danh sách route lấy thẳng từ router nên route mới thêm tự được
// kiểm tra: quên @Roles ở khu giáo viên/quản trị, hoặc lỡ mở công khai, thì test này báo lỗi

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
interface Route {
  method: Method;
  /** Đường dẫn khai báo, bỏ tiền tố /api/v1: /attempts/:id */
  path: string;
}

/** Route không cần đăng nhập. Thêm vào đây nghĩa là cố ý mở cho khách */
const PUBLIC_ROUTES = new Set([
  'GET /',
  'GET /settings/public',
  'GET /subjects',
  'GET /subjects/:id/topics',
  // Kiểm tra bằng chữ ký trên URL thay cho access token; ảnh đại diện thì công khai
  'GET /media/avatars/:file',
  'GET /media/questions/:file',
  'GET /media/recordings/:file',
  'GET /media/teacher-credentials/:file',
]);
const isPublic = (route: Route) => route.path.startsWith('/auth/') || PUBLIC_ROUTES.has(key(route));

/** Route mọi vai trò đã đăng nhập đều dùng được; ngoài danh sách này thì chỉ một vai trò được vào */
const SHARED_ROUTES = new Set([
  'GET /me',
  'PATCH /me',
  'PATCH /me/password',
  'POST /me/avatar',
  'DELETE /me/avatar',
  'GET /me/login-history',
  // Service tự chặn khi không phải học viên
  'PUT /me/voice-consent',
  'GET /me/notifications',
  'GET /me/notifications/unread-count',
  'POST /me/notifications/read-all',
  'POST /me/notifications/:id/read',
  'GET /exams',
  'GET /exams/:id',
]);

function ownerRole({ path }: Route): RoleCode {
  if (path.startsWith('/admin/')) return RoleCode.ADMIN;
  if (path.startsWith('/teacher/')) return RoleCode.TEACHER;
  return RoleCode.STUDENT;
}

const key = ({ method, path }: Route) => `${method.toUpperCase()} ${path}`;

/** Mọi route đã đăng ký với Express, kể cả route ẩn khỏi Swagger */
function listRoutes(app: INestApplication<App>): Route[] {
  const { stack } = (app.getHttpAdapter().getInstance() as Express).router;
  return stack.flatMap(({ route }) => {
    if (!route) return [];
    const { path, methods } = route as unknown as {
      path: string;
      methods: Partial<Record<Method, boolean>>;
    };
    return (Object.keys(methods) as Method[]).map((method) => ({
      method,
      path: path.replace(/^\/api\/v1/, '') || '/',
    }));
  });
}

/** UUID hợp lệ nhưng không có trong DB: nếu guard bỏ lọt thì cũng không đụng dữ liệu nào */
const MISSING_ID = '00000000-0000-4000-8000-000000000000';

describe('Phân quyền toàn hệ thống (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let routes: Route[];
  let studentUser: { id: string; email: string };
  let teacherUser: { id: string; email: string };
  const tokens = {} as Record<RoleCode, string>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    routes = listRoutes(app);
    studentUser = await createUser(prisma, RoleCode.STUDENT);
    teacherUser = await createUser(prisma, RoleCode.TEACHER);
    tokens.STUDENT = await login(app, studentUser.email);
    tokens.TEACHER = await login(app, teacherUser.email);
    tokens.ADMIN = await login(app, (await createAdmin(prisma)).email);
  });

  afterAll(async () => {
    await app.close();
  });

  const call = ({ method, path }: Route, token?: string) => {
    const req = request(app.getHttpServer())[method](`/api/v1${path.replace(/:\w+/g, MISSING_ID)}`);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  /** Gọi lần lượt mọi route, trả về các route có mã trạng thái khác mong đợi */
  async function unexpected(list: Route[], status: number, token?: string): Promise<string[]> {
    const wrong: string[] = [];
    for (const route of list) {
      const res = await call(route, token);
      if (res.status !== status) wrong.push(`${key(route)} → ${res.status}`);
    }
    return wrong;
  }

  it('đọc được danh sách route; danh sách công khai, dùng chung không có mục thừa', () => {
    expect(routes.length).toBeGreaterThan(150);
    const known = new Set(routes.map(key));
    expect([...PUBLIC_ROUTES, ...SHARED_ROUTES].filter((item) => !known.has(item))).toEqual([]);
  });

  it('không đăng nhập: mọi route không công khai trả 401', async () => {
    expect(
      await unexpected(
        routes.filter((route) => !isPublic(route)),
        401,
      ),
    ).toEqual([]);
  });

  it.each([RoleCode.STUDENT, RoleCode.TEACHER, RoleCode.ADMIN])(
    '%s: gọi route của vai trò khác luôn trả 403',
    async (role) => {
      const foreign = routes.filter(
        (route) => !isPublic(route) && !SHARED_ROUTES.has(key(route)) && ownerRole(route) !== role,
      );
      expect(foreign.length).toBeGreaterThan(0);
      expect(await unexpected(foreign, 403, tokens[role])).toEqual([]);
    },
  );

  it('token giả (sai khóa, không ký, refresh token) đều bị từ chối', async () => {
    const jwt = new JwtService();
    const payload = { sub: studentUser.id, role: RoleCode.ADMIN };
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const secret = app
      .get<ConfigService, ConfigService<Env, true>>(ConfigService)
      .get('JWT_ACCESS_SECRET', { infer: true });
    const forged = {
      wrongSecret: await jwt.signAsync(payload, { secret: 'x'.repeat(48) }),
      unsigned: `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.`,
      expired: await jwt.signAsync(payload, { secret, expiresIn: -1 }),
      refreshToken: await app.get(TokenService).createRefreshToken(studentUser.id),
    };
    for (const [name, token] of Object.entries(forged)) {
      const res = await call({ method: 'get', path: '/me' }, token);
      expect(res.status, name).toBe(401);
    }
  });

  describe('Quyền sở hữu của giáo viên', () => {
    let exam: ExamFixture;
    let other: ReturnType<typeof api>;

    beforeAll(async () => {
      exam = await createExam(prisma, teacherUser.id);
      other = api(app, await login(app, (await createUser(prisma, RoleCode.TEACHER)).email));
    });

    it('đề của giáo viên khác coi như không tồn tại, kể cả với giáo viên', async () => {
      const url = `/teacher/exams/${exam.examId}`;
      const section = `${url}/sections/${exam.sectionId}`;
      const responses = [
        await other.get(url),
        await other.get(`${url}/preview`),
        await other.get(`${url}/validation`),
        await other.get(`${url}/auto-fill/coverage`),
        await other.post(`${url}/publish`),
        await other.post(`${url}/unpublish`),
        await other.delete(url),
        await other.delete(section),
        await other.delete(`${section}/questions/${exam.questions[0].examQuestionId}`),
      ];
      for (const res of responses) {
        expect(res.status, res.request.url).toBe(404);
        expect(errorOf(res).code, res.request.url).toBe('EXAM_NOT_FOUND');
      }
      const row = await prisma.exam.findUniqueOrThrow({ where: { id: exam.examId } });
      expect(row).toMatchObject({ status: 'PUBLISHED', deletedAt: null });
    });

    it('câu hỏi của giáo viên khác: xem được (ngân hàng dùng chung) nhưng không xóa được', async () => {
      const { id } = await prisma.question.findFirstOrThrow({
        where: { authorId: teacherUser.id },
        select: { id: true },
      });
      expect((await other.get(`/teacher/questions/${id}`)).status).toBe(200);
      expect((await other.delete(`/teacher/questions/${id}`)).status).toBe(403);
      await other.post('/teacher/questions/bulk-delete', { ids: [id] });
      const row = await prisma.question.findUniqueOrThrow({ where: { id } });
      expect(row.deletedAt).toBeNull();
    });
  });

  it('đang làm bài: không API nào của học viên trả đáp án, giải thích, bài mẫu, lời thoại', async () => {
    const SECRET = 'KHONG-DUOC-LO';
    const exam = await createExam(prisma, teacherUser.id);
    const inExam = { examQuestions: { some: { section: { examId: exam.examId } } } };
    const question = await prisma.question.findFirstOrThrow({
      where: inExam,
      select: { topicId: true, skill: true, part: true },
    });
    const group = await prisma.questionGroup.create({
      data: {
        ...question,
        authorId: teacherUser.id,
        status: 'ACTIVE',
        passage: 'Đoạn văn được hiện',
        transcript: `${SECRET} transcript`,
      },
      select: { id: true },
    });
    await prisma.question.updateMany({
      where: inExam,
      data: {
        explanation: `${SECRET} explanation`,
        sampleAnswer: `${SECRET} sampleAnswer`,
      },
    });
    const { id: firstQuestionId } = await prisma.question.findFirstOrThrow({
      where: inExam,
      select: { id: true },
    });
    await prisma.question.update({
      where: { id: firstQuestionId },
      data: { groupId: group.id, orderInGroup: 1 },
    });

    const student = api(app, tokens.STUDENT);
    const started = await student.post(`/exams/${exam.examId}/attempts`, { mode: 'FULL' });
    expect(started.status).toBe(201);
    const { id } = data<AttemptDetail>(started);
    const [first] = exam.questions;
    const saved = await student.put(`/attempts/${id}/answers/${first.examQuestionId}`, {
      selectedOptionId: first.correctOptionId,
      answeredAt: new Date().toISOString(),
    });
    expect(saved.status).toBe(200);

    const opened = [
      started,
      saved,
      await student.get(`/attempts/${id}`),
      await student.get('/me/attempts/in-progress'),
      await student.get('/me/attempts'),
      await student.get(`/exams/${exam.examId}`),
    ];
    for (const res of opened) {
      expect(res.status, res.request.url).toBeLessThan(300);
      const body = JSON.stringify(res.body);
      expect(body, res.request.url).not.toContain(SECRET);
      expect(body, res.request.url).not.toMatch(
        /"(isCorrect|correctOptionId|explanation|sampleAnswer|transcript)"/,
      );
    }
    expect(JSON.stringify(started.body)).toContain('Đoạn văn được hiện');

    // Hai đường xem đáp án đều khóa tới khi nộp bài
    for (const url of [
      `/attempts/${id}/review`,
      `/attempts/${id}/questions/${first.examQuestionId}/ai-explanation`,
    ]) {
      const res = await student.get(url);
      expect(res.status, url).toBe(409);
      expect(errorOf(res).code, url).toBe('ATTEMPT_NOT_SUBMITTED');
    }

    // Nộp xong thì xem được: chắc chắn phép thử ở trên có dữ liệu để lộ
    expect((await student.post(`/attempts/${id}/submit`)).status).toBe(200);
    const review = await student.get(`/attempts/${id}/review`);
    expect(JSON.stringify(review.body)).toContain(`${SECRET} transcript`);
    expect(JSON.stringify(review.body)).toContain(`${SECRET} explanation`);
  });
});

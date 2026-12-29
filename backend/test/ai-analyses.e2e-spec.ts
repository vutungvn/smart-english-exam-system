import { setTimeout as sleep } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { UserThrottlerGuard } from '../src/common/guards/user-throttler.guard.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { RoleCode } from '../src/common/constants/roles.js';
import { AiProvider } from '../src/infra/ai/ai-provider.js';
import { budgetKey, pacificDay } from '../src/infra/ai/ai-quota.js';
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { RedisService } from '../src/infra/redis/redis.service.js';
import type { AdminSettings } from '../src/modules/settings/settings.types.js';
import type {
  AiAnalysisLatest,
  AiAnalysisRequest,
  AiAnalysisView,
} from '../src/modules/ai-analyses/ai-analyses.types.js';
import type { AiTodayStats } from '../src/modules/admin-ai/admin-ai.types.js';
import type { AttemptDetail } from '../src/modules/attempts/attempts.types.js';
import {
  api,
  createAdmin,
  createExam,
  createUser,
  data,
  errorOf,
  login,
  type ExamFixture,
} from './e2e/helpers.js';

type Client = ReturnType<typeof api>;

describe('AI phân tích năng lực (e2e, SPRINT-60 phần 2)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let teacher: { id: string; email: string };
  let exam: ExamFixture;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // Route đăng nhập giới hạn 10 lần/phút mỗi IP: file này đăng nhập nhiều hơn
      .overrideProvider(UserThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    teacher = await createUser(prisma, RoleCode.TEACHER);
    // 20 câu Part 5 cùng một chủ đề: một bài là đủ dữ liệu phân tích
    exam = await createExam(prisma, teacher.id, { questionCount: 20 });
  });

  afterAll(async () => {
    await app.close();
  });

  async function newStudent() {
    const user = await createUser(prisma, RoleCode.STUDENT);
    return { id: user.id, client: api(app, await login(app, user.email)) };
  }

  /** Làm cả đề: `correct` câu đầu đúng, còn lại sai */
  async function doAttempt(client: Client, correct: number): Promise<void> {
    const started = await client.post(`/exams/${exam.examId}/attempts`, { mode: 'FULL' });
    expect(started.status).toBe(201);
    const attemptId = data<AttemptDetail>(started).id;
    for (const [index, question] of exam.questions.entries()) {
      const saved = await client.put(`/attempts/${attemptId}/answers/${question.examQuestionId}`, {
        selectedOptionId: index < correct ? question.correctOptionId : question.wrongOptionId,
        answeredAt: new Date().toISOString(),
      });
      expect(saved.status).toBe(200);
    }
    expect((await client.post(`/attempts/${attemptId}/submit`)).status).toBe(200);
  }

  async function requestAnalysis(client: Client): Promise<AiAnalysisRequest> {
    const res = await client.post('/ai/analyses');
    expect(res.status).toBe(202);
    return data<AiAnalysisRequest>(res);
  }

  /** Hỏi lại trạng thái tới khi xong (hàng đợi chạy nền) */
  async function waitDone(client: Client, id: string): Promise<AiAnalysisView> {
    const until = Date.now() + 20_000;
    for (;;) {
      const res = await client.get(`/ai/analyses/${id}`);
      expect(res.status).toBe(200);
      const analysis = data<AiAnalysisView>(res);
      if (analysis.status === 'DONE') return analysis;
      if (Date.now() > until) throw new Error('Lượt phân tích chưa xong sau 20 giây');
      await sleep(200);
    }
  }

  /** Học viên đủ dữ liệu (đúng 5/20 → chủ đề yếu nặng) và đã có một lần AI phân tích xong */
  async function analyzedStudent() {
    const student = await newStudent();
    await doAttempt(student.client, 5);
    const first = await requestAnalysis(student.client);
    const done = await waitDone(student.client, first.analysis.id);
    return { ...student, first, done };
  }

  async function setAiSettings(value: object): Promise<void> {
    await prisma.systemSetting.update({ where: { group: 'ai' }, data: { value } });
  }

  it('chưa đủ dữ liệu: từ chối, không tạo lượt phân tích', async () => {
    const { id, client } = await newStudent();
    const res = await client.post('/ai/analyses');
    expect(res.status).toBe(422);
    expect(errorOf(res).code).toBe('ANALYSIS_NOT_ENOUGH_DATA');
    expect(await prisma.aiAnalysis.count({ where: { studentId: id } })).toBe(0);

    const latest = data<AiAnalysisLatest>(await client.get('/ai/analyses/latest'));
    expect(latest).toMatchObject({ analysis: null, statsChanged: false, quota: { used: 0 } });
  });

  it('đủ dữ liệu: chạy nền tới DONE, AI viết đúng các điểm yếu của số liệu, trừ 1 lượt', async () => {
    const { client, first, done } = await analyzedStudent();
    expect(first.reused).toBe(false);
    expect(first.analysis).toMatchObject({ status: 'PENDING', source: null, content: null });
    expect(first.quota).toMatchObject({ limit: 3, used: 0 });

    expect(done).toMatchObject({ source: 'AI', fallbackReason: null, model: 'fake' });
    expect(done.completedAt).not.toBeNull();
    expect(done.stats.weaknesses).toHaveLength(1);
    const [weak] = done.stats.weaknesses;
    expect(weak).toMatchObject({ kind: 'TOPIC', rate: 25, severity: 'SEVERE' });
    expect(done.content?.summary).toMatch(/^\[Dữ liệu mẫu, chưa gọi AI\]/);
    expect(done.content?.weaknesses).toEqual([
      expect.objectContaining({
        kind: 'TOPIC',
        topicId: weak.topicId,
        name: weak.name,
        actions: expect.any(Array) as unknown,
      }),
    ]);

    const latest = data<AiAnalysisLatest>(await client.get('/ai/analyses/latest'));
    expect(latest.analysis?.id).toBe(done.id);
    expect(latest.statsChanged).toBe(false);
    expect(latest.quota).toMatchObject({ used: 1, remaining: 2 });
  });

  it('số liệu không đổi: trả lại kết quả cũ, không tính lượt; làm thêm bài thì phân tích mới', async () => {
    const { client, done } = await analyzedStudent();

    const again = await requestAnalysis(client);
    expect(again.reused).toBe(true);
    expect(again.analysis).toMatchObject({ id: done.id, status: 'DONE' });
    expect(again.quota.used).toBe(1);

    await doAttempt(client, 15);
    const latest = data<AiAnalysisLatest>(await client.get('/ai/analyses/latest'));
    expect(latest.analysis?.id).toBe(done.id);
    expect(latest.statsChanged).toBe(true);

    const next = await requestAnalysis(client);
    expect(next.reused).toBe(false);
    expect(next.analysis.id).not.toBe(done.id);
    await waitDone(client, next.analysis.id);
    const after = data<AiAnalysisLatest>(await client.get('/ai/analyses/latest'));
    expect(after).toMatchObject({ statsChanged: false, quota: { used: 2 } });
    expect(after.analysis?.id).toBe(next.analysis.id);
  });

  it('hết lượt trong ngày: từ chối kèm giờ có lượt mới, vẫn xem được lần mới nhất', async () => {
    const { client, done } = await analyzedStudent();
    await doAttempt(client, 10);
    await setAiSettings({ analysisDailyLimit: 1 });
    try {
      const res = await client.post('/ai/analyses');
      expect(res.status).toBe(429);
      expect(errorOf(res)).toMatchObject({
        code: 'AI_QUOTA_EXCEEDED',
        details: { limit: 1, resetAt: expect.any(String) as unknown },
      });

      const latest = data<AiAnalysisLatest>(await client.get('/ai/analyses/latest'));
      expect(latest.analysis?.id).toBe(done.id);
      expect(latest.quota).toMatchObject({ limit: 1, used: 1, remaining: 0 });
    } finally {
      await setAiSettings({});
    }
  });

  it('AI trả sai cấu trúc mọi lần: lời khuyên theo quy tắc (AI_ERROR), không trừ lượt', async () => {
    const { client } = await newStudent();
    await doAttempt(client, 5);
    const generateJson = vi
      .spyOn(app.get(AiProvider), 'generateJson')
      .mockResolvedValue({ text: '{"summary":""}', inputTokens: 0, outputTokens: 0 });
    try {
      const { analysis } = await requestAnalysis(client);
      const done = await waitDone(client, analysis.id);
      expect(done).toMatchObject({ source: 'RULE', fallbackReason: 'AI_ERROR', model: null });
      expect(done.content?.weaknesses).toHaveLength(done.stats.weaknesses.length);
      expect(done.content?.weaknesses[0].actions.length).toBeGreaterThanOrEqual(2);
      // Hổng kiến thức nền (câu Dễ đúng 25%) có lưu ý riêng
      expect(done.content?.notes.join(' ')).toMatch(/kiến thức nền/);
    } finally {
      generateJson.mockRestore();
    }

    const latest = data<AiAnalysisLatest>(await client.get('/ai/analyses/latest'));
    expect(latest.quota.used).toBe(0);

    // Lần trước chỉ là lời khuyên theo quy tắc: bấm lại thì gọi AI, không dùng lại
    const retry = await requestAnalysis(client);
    expect(retry.reused).toBe(false);
    expect(await waitDone(client, retry.analysis.id)).toMatchObject({ source: 'AI' });
  });

  it('hệ thống hết lượt AI trong ngày: lời khuyên theo quy tắc (AI_BUDGET_EXHAUSTED)', async () => {
    const { client } = await newStudent();
    await doAttempt(client, 5);
    const redis = app.get(RedisService);
    const key = budgetKey(pacificDay(new Date()));
    await redis.incrby(key, 1_000_000);
    try {
      const { analysis } = await requestAnalysis(client);
      const done = await waitDone(client, analysis.id);
      expect(done).toMatchObject({ source: 'RULE', fallbackReason: 'AI_BUDGET_EXHAUSTED' });
      expect(done.content?.summary.length).toBeGreaterThan(0);
    } finally {
      await redis.decrby(key, 1_000_000);
    }
  });

  it('hai yêu cầu cùng lúc: chỉ một lượt phân tích', async () => {
    const { id, client } = await newStudent();
    await doAttempt(client, 5);
    const [a, b] = await Promise.all([client.post('/ai/analyses'), client.post('/ai/analyses')]);
    expect([a.status, b.status]).toEqual([202, 202]);
    expect(data<AiAnalysisRequest>(a).analysis.id).toBe(data<AiAnalysisRequest>(b).analysis.id);
    expect(await prisma.aiAnalysis.count({ where: { studentId: id } })).toBe(1);
  });

  it('phân quyền: học viên khác không xem được, giáo viên bị từ chối', async () => {
    const { done } = await analyzedStudent();
    const other = await newStudent();
    const res = await other.client.get(`/ai/analyses/${done.id}`);
    expect(res.status).toBe(404);
    expect(errorOf(res).code).toBe('ANALYSIS_NOT_FOUND');

    const teacherClient = api(app, await login(app, teacher.email));
    expect((await teacherClient.post('/ai/analyses')).status).toBe(403);
    expect((await teacherClient.get('/ai/analyses/latest')).status).toBe(403);
  });

  it('trang quản trị: lượt phân tích nằm trong số liệu hôm nay', async () => {
    await analyzedStudent();
    const admin = api(app, await login(app, (await createAdmin(prisma)).email));
    const today = data<AiTodayStats>(await admin.get('/admin/ai/today'));
    expect(today.analysisUsed).toBeGreaterThanOrEqual(1);
    expect(today.used).toBe(
      today.explanationUsed + today.swGradingUsed + today.analysisUsed + today.chatUsed,
    );

    const { ai } = data<AdminSettings>(await admin.get('/admin/settings'));
    expect(ai.values.analysisDailyLimit).toBe(3);
  });
});

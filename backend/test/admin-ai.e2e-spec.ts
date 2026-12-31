import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { RoleCode } from '../src/common/constants/roles.js';
import { AiCallStatus, AiFeature } from '../src/generated/prisma/enums.js';
import { AiCacheStatsService } from '../src/infra/ai/ai-cache-stats.service.js';
import { AiGateway } from '../src/infra/ai/ai-gateway.service.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { RedisService } from '../src/infra/redis/redis.service.js';
import { SETTING_DEFAULTS } from '../src/infra/settings/settings.schema.js';
import type { AiTodayStats, AiUsageStats } from '../src/modules/admin-ai/admin-ai.types.js';
import type { AdminSettings } from '../src/modules/settings/settings.types.js';
import {
  api,
  createAdmin,
  createTestApp,
  createUser,
  data,
  errorOf,
  login,
} from './e2e/helpers.js';

const { SUCCESS, FAILED, INVALID_OUTPUT } = AiCallStatus;
const { EXPLANATION, SW_GRADING, EMBEDDING } = AiFeature;

describe('Thống kê AI /admin/ai (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: ReturnType<typeof api>;
  let student: ReturnType<typeof api>;
  let teacher: ReturnType<typeof api>;
  const logIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    admin = api(app, await login(app, (await createAdmin(prisma)).email));
    const studentUser = await createUser(prisma, RoleCode.STUDENT);
    const otherStudent = await createUser(prisma, RoleCode.STUDENT);
    student = api(app, await login(app, studentUser.email));
    teacher = api(app, await login(app, (await createUser(prisma, RoleCode.TEACHER)).email));

    // Nhật ký giả trong một kỳ đã qua (01/2026) để không lẫn lượt gọi thật của các test khác.
    // Test chạy với FakeAiProvider nên model chính là "fake"
    const rows = [
      // 23:30 ngày 10/01 giờ VN: vẫn là ngày 10/01
      {
        at: '2026-01-10T16:30:00Z',
        feature: EXPLANATION,
        status: SUCCESS,
        model: 'fake',
        latencyMs: 1000,
        inputTokens: 100,
        outputTokens: 20,
        userId: studentUser.id,
      },
      // 00:30 ngày 11/01 giờ VN
      {
        at: '2026-01-10T17:30:00Z',
        feature: SW_GRADING,
        status: FAILED,
        errorCode: '429',
        model: 'fake',
        latencyMs: 200,
        userId: studentUser.id,
      },
      {
        at: '2026-01-11T03:00:00Z',
        feature: SW_GRADING,
        status: SUCCESS,
        model: 'old-model',
        latencyMs: 3000,
        inputTokens: 300,
        outputTokens: 50,
        userId: otherStudent.id,
      },
      {
        at: '2026-01-11T03:01:00Z',
        feature: SW_GRADING,
        status: INVALID_OUTPUT,
        model: 'fake',
        latencyMs: 500,
        userId: otherStudent.id,
      },
      {
        at: '2026-01-12T01:00:00Z',
        feature: EXPLANATION,
        status: FAILED,
        errorCode: 'TIMEOUT',
        model: 'fake',
        latencyMs: 30000,
        userId: null,
      },
      // Hệ thống tạo vector cho kho kiến thức: không gắn người dùng
      {
        at: '2026-01-12T02:00:00Z',
        feature: EMBEDDING,
        status: SUCCESS,
        model: 'fake',
        latencyMs: 2000,
        userId: null,
      },
      // 23:59 ngày 09/01 giờ VN: ngoài kỳ
      {
        at: '2026-01-09T16:59:00Z',
        feature: EXPLANATION,
        status: SUCCESS,
        model: 'fake',
        latencyMs: 100,
        userId: studentUser.id,
      },
    ];
    for (const { at, ...row } of rows) {
      const log = await prisma.aiUsageLog.create({ data: { ...row, createdAt: new Date(at) } });
      logIds.push(log.id);
    }
    // Bỏ số liệu còn lưu từ lần chạy trước
    expect((await admin.post('/admin/dashboard/refresh')).status).toBe(200);
  });

  afterAll(async () => {
    await prisma.aiUsageLog.deleteMany({ where: { id: { in: logIds } } });
    await prisma.systemSetting.update({ where: { group: 'ai' }, data: { value: {} } });
    await app.close();
  });

  it('chỉ admin được xem', async () => {
    for (const caller of [student, teacher]) {
      expect((await caller.get('/admin/ai/usage')).status).toBe(403);
      expect((await caller.get('/admin/ai/today')).status).toBe(403);
    }
    expect((await api(app).get('/admin/ai/today')).status).toBe(401);
  });

  it('tổng hợp theo kỳ: chỉ số, mốc theo ngày giờ Việt Nam, model, loại lỗi', async () => {
    const cache = app.get(AiCacheStatsService);
    await app.get(RedisService).del('ai:explanation-cache');
    // 17:30 UTC ngày 12/01 đã là ngày 13/01 giờ VN: ngoài kỳ
    await cache.record('hits', new Date('2026-01-12T17:30:00Z'));
    await cache.record('hits', new Date('2026-01-12T16:30:00Z'));
    await cache.record('hits', new Date('2026-01-10T03:00:00Z'));
    await cache.record('misses', new Date('2026-01-10T03:00:00Z'));

    const res = await admin.get('/admin/ai/usage?from=2026-01-10&to=2026-01-12');
    expect(res.status).toBe(200);
    const stats = data<AiUsageStats>(res);

    expect(stats).toMatchObject({
      range: { from: '2026-01-10', to: '2026-01-12' },
      granularity: 'day',
      simulated: true,
    });
    expect(stats.summary).toEqual({
      calls: 6,
      success: 3,
      failed: 2,
      invalidOutput: 1,
      successRate: 50,
      inputTokens: 400,
      outputTokens: 70,
      // Độ trễ chỉ tính 3 lượt thành công: 1000, 2000 và 3000 ms
      avgLatencyMs: 2000,
      p95LatencyMs: 2900,
      users: 2,
    });
    expect(stats.explanationCache).toEqual({ hits: 2, misses: 1, hitRate: 66.7 });
    expect(stats.points).toEqual([
      { bucket: '2026-01-10', explanation: 1, swGrading: 0, analysis: 0, chat: 0, embedding: 0 },
      { bucket: '2026-01-11', explanation: 0, swGrading: 3, analysis: 0, chat: 0, embedding: 0 },
      { bucket: '2026-01-12', explanation: 1, swGrading: 0, analysis: 0, chat: 0, embedding: 1 },
    ]);
    expect(stats.models).toEqual([
      { model: 'fake', role: 'PRIMARY', calls: 5, success: 2 },
      { model: 'old-model', role: 'OTHER', calls: 1, success: 1 },
    ]);
    expect(stats.errors).toEqual([
      { type: 'RATE_LIMITED', count: 1 },
      { type: 'SERVER_ERROR', count: 0 },
      { type: 'TIMEOUT', count: 1 },
      { type: 'NETWORK', count: 0 },
      { type: 'INVALID_OUTPUT', count: 1 },
      { type: 'OTHER', count: 0 },
    ]);
  });

  it('đã có API key: bỏ các lượt của model "fake" khỏi mọi số liệu theo kỳ', async () => {
    const usesFake = vi.spyOn(app.get(AiGateway), 'usesFake', 'get').mockReturnValue(false);
    try {
      const stats = data<AiUsageStats>(
        await admin.get('/admin/ai/usage?from=2026-01-10&to=2026-01-12'),
      );
      // Chỉ còn lượt của old-model
      expect(stats.simulated).toBe(false);
      expect(stats.summary).toMatchObject({ calls: 1, success: 1, successRate: 100, users: 1 });
      expect(stats.points).toEqual([
        { bucket: '2026-01-10', explanation: 0, swGrading: 0, analysis: 0, chat: 0, embedding: 0 },
        { bucket: '2026-01-11', explanation: 0, swGrading: 1, analysis: 0, chat: 0, embedding: 0 },
        { bucket: '2026-01-12', explanation: 0, swGrading: 0, analysis: 0, chat: 0, embedding: 0 },
      ]);
      expect(stats.models).toEqual([{ model: 'old-model', role: 'OTHER', calls: 1, success: 1 }]);
      expect(stats.errors.every((error) => error.count === 0)).toBe(true);
    } finally {
      usesFake.mockRestore();
    }
  });

  it('kỳ không có lượt gọi: số 0, tỉ lệ và độ trễ là null, vẫn đủ mốc', async () => {
    const stats = data<AiUsageStats>(
      await admin.get('/admin/ai/usage?from=2025-06-01&to=2025-06-03'),
    );
    expect(stats.summary).toMatchObject({
      calls: 0,
      successRate: null,
      avgLatencyMs: null,
      p95LatencyMs: null,
      users: 0,
    });
    expect(stats.points).toHaveLength(3);
    expect(stats.models).toEqual([]);
  });

  it('kỳ không hợp lệ → 400', async () => {
    const res = await admin.get('/admin/ai/usage?from=2026-01-12&to=2026-01-10');
    expect(res.status).toBe(400);
    expect(errorOf(res).code).toBe('BAD_REQUEST');
  });

  it('hôm nay: theo hạn mức đang cấu hình, đổi hạn mức là thấy ngay', async () => {
    const before = data<AiTodayStats>(await admin.get('/admin/ai/today'));
    expect(before).toMatchObject({
      budget: SETTING_DEFAULTS.ai.dailyBudget,
      explanationCap: 700,
      swGradingReserved: 300,
      embeddingLimit: 900,
      simulated: true,
    });
    // Lượt tạo vector đếm riêng, không cộng vào tổng
    expect(before.used).toBe(
      before.explanationUsed + before.swGradingUsed + before.analysisUsed + before.chatUsed,
    );
    expect(new Date(before.resetAt).getTime()).toBeGreaterThan(Date.now());

    const { ai } = data<AdminSettings>(await admin.get('/admin/settings'));
    const saved = await admin.patch('/admin/settings/ai', {
      ...SETTING_DEFAULTS.ai,
      dailyBudget: 200,
      swGradingReservedPercent: 25,
      updatedAt: ai.updatedAt,
    });
    expect(saved.status).toBe(200);

    expect(data<AiTodayStats>(await admin.get('/admin/ai/today'))).toMatchObject({
      budget: 200,
      explanationCap: 150,
      swGradingReserved: 50,
    });
  });
});

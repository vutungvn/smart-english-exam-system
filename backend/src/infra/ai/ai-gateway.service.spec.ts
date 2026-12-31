import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { AiCallStatus, AiFeature } from '../../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SystemSettingsService } from '../settings/system-settings.service.js';
import { AiGateway } from './ai-gateway.service.js';
import { AiProvider, AiProviderError } from './ai-provider.js';
import type { AiQuotaService } from './ai-quota.service.js';
import {
  EMBEDDING_DIMENSIONS,
  type AiGenerateRequest,
  type AiProviderRequest,
  type AiProviderResponse,
  type AiProviderStreamRequest,
  type AiStreamChunk,
  type AiStreamRequest,
} from './ai.types.js';

// Bỏ thời gian chờ giữa các lần thử
vi.mock('node:timers/promises', () => ({ setTimeout: () => Promise.resolve() }));

type Reply = string | AiProviderError;

/** Trả lần lượt các kết quả cho trước, ghi lại model của từng lần gọi */
class ScriptedProvider extends AiProvider {
  readonly models = ['main', 'backup'];
  readonly embeddingModel = 'embedding';
  readonly calls: string[] = [];
  /** Kết quả lần lượt của embed: danh sách vector hoặc lỗi */
  embedReplies: (number[][] | AiProviderError)[] = [];

  /** Kịch bản của từng lần gọi streamText: lần lượt các đoạn, lỗi, hoặc 'hang' (treo mãi) */
  streams: (string | AiStreamChunk | AiProviderError)[][] = [];

  async *streamText(request: AiProviderStreamRequest): AsyncIterable<AiStreamChunk> {
    this.calls.push(request.model);
    for (const step of this.streams.shift() ?? [new AiProviderError('hết kịch bản', 500)]) {
      await Promise.resolve();
      if (step instanceof AiProviderError) throw step;
      if (step === 'hang') await new Promise(() => {});
      yield typeof step === 'string' ? { text: step } : step;
    }
  }

  constructor(private readonly replies: Reply[]) {
    super();
  }

  embed(): Promise<number[][]> {
    this.calls.push(this.embeddingModel);
    const reply = this.embedReplies.shift() ?? new AiProviderError('hết kịch bản', 500);
    return reply instanceof AiProviderError ? Promise.reject(reply) : Promise.resolve(reply);
  }

  generateJson(request: AiProviderRequest): Promise<AiProviderResponse> {
    this.calls.push(request.model);
    const reply = this.replies.shift() ?? new AiProviderError('hết kịch bản', 500);
    if (reply instanceof AiProviderError) return Promise.reject(reply);
    return Promise.resolve({ text: reply, inputTokens: 10, outputTokens: 5 });
  }
}

/** Bộ đếm lượt trong bộ nhớ thay cho Redis */
class MemoryQuota {
  readonly counts = new Map<string, number>();

  take(key: string, limit: number, amount = 1): Promise<boolean> {
    const used = (this.counts.get(key) ?? 0) + amount;
    if (used > limit) return Promise.resolve(false);
    this.counts.set(key, used);
    return Promise.resolve(true);
  }

  give(key: string, amount = 1): Promise<void> {
    this.counts.set(key, (this.counts.get(key) ?? 0) - amount);
    return Promise.resolve();
  }

  used(key: string): Promise<number> {
    return Promise.resolve(this.counts.get(key) ?? 0);
  }

  total(prefix: string): number {
    return [...this.counts]
      .filter(([key]) => key.startsWith(prefix))
      .reduce((sum, [, value]) => sum + value, 0);
  }
}

const schema = z.object({ answer: z.string() });
type Answer = z.infer<typeof schema>;
const OK = JSON.stringify({ answer: 'ok' });

const request = (
  overrides: Partial<AiGenerateRequest<Answer>> = {},
): AiGenerateRequest<Answer> => ({
  feature: AiFeature.EXPLANATION,
  userId: 'student-1',
  userDailyLimit: 20,
  schema,
  systemInstruction: 'system',
  prompt: 'prompt',
  fake: () => ({ answer: 'fake' }),
  ...overrides,
});

function setup(replies: Reply[], budget = 1000) {
  const provider = new ScriptedProvider(replies);
  const quota = new MemoryQuota();
  const create = vi.fn<
    (args: { data: { status: AiCallStatus; errorCode?: string } }) => Promise<object>
  >(() => Promise.resolve({}));
  const prisma = { aiUsageLog: { create } } as unknown as PrismaService;
  const settings = {
    get: () => Promise.resolve({ dailyBudget: budget, explainDailyLimit: 20 }),
  } as unknown as SystemSettingsService;
  const gateway = new AiGateway(provider, quota as unknown as AiQuotaService, prisma, settings);
  const statuses = () => create.mock.calls.map(([args]) => args.data.status);
  const errorCodes = () => create.mock.calls.map(([args]) => args.data.errorCode);
  return { gateway, provider, quota, statuses, errorCodes };
}

describe('AiGateway', () => {
  it('gọi model chính, trả kết quả đã kiểm tra và tính 1 lượt', async () => {
    const { gateway, provider, quota, statuses } = setup([OK]);
    await expect(gateway.generate(request())).resolves.toEqual({
      data: { answer: 'ok' },
      model: 'main',
    });
    expect(provider.calls).toEqual(['main']);
    expect(statuses()).toEqual([AiCallStatus.SUCCESS]);
    expect(quota.total('ai:quota:')).toBe(1);
    expect(quota.total('ai:budget:')).toBe(1);
  });

  it('model chính hết lượt (429) thì chuyển sang model dự phòng', async () => {
    const { gateway, provider, statuses } = setup([new AiProviderError('quota', 429), OK]);
    await expect(gateway.generate(request())).resolves.toMatchObject({ model: 'backup' });
    expect(provider.calls).toEqual(['main', 'backup']);
    expect(statuses()).toEqual([AiCallStatus.FAILED, AiCallStatus.SUCCESS]);
  });

  it('lỗi tạm thời (503, quá thời gian chờ) thì thử lại cùng model', async () => {
    const { gateway, provider } = setup([new AiProviderError('busy', 503), OK]);
    await expect(gateway.generate(request())).resolves.toMatchObject({ model: 'main' });
    expect(provider.calls).toEqual(['main', 'main']);
  });

  it('kết quả sai cấu trúc thì thử lại, hết lượt thử thì sang model dự phòng', async () => {
    const { gateway, provider, statuses } = setup(['{"wrong":1}', 'không phải JSON', OK]);
    await expect(gateway.generate(request())).resolves.toMatchObject({ model: 'backup' });
    expect(provider.calls).toEqual(['main', 'main', 'backup']);
    expect(statuses()).toEqual([
      AiCallStatus.INVALID_OUTPUT,
      AiCallStatus.INVALID_OUTPUT,
      AiCallStatus.SUCCESS,
    ]);
  });

  it('quá thời gian chờ thì sang model dự phòng ngay; đứt kết nối thì thử lại', async () => {
    const slow = setup([new AiProviderError('hết giờ', undefined, true), OK]);
    await expect(slow.gateway.generate(request())).resolves.toMatchObject({ model: 'backup' });
    expect(slow.errorCodes()).toEqual(['TIMEOUT', undefined]);

    const broken = setup([new AiProviderError('fetch failed'), OK]);
    await expect(broken.gateway.generate(request())).resolves.toMatchObject({ model: 'main' });
    expect(broken.errorCodes()).toEqual(['NETWORK', undefined]);
  });

  it('cả hai model hết lượt thì báo AI_UNAVAILABLE và trả lại lượt đã giữ', async () => {
    const { gateway, quota } = setup([
      new AiProviderError('quota', 429),
      new AiProviderError('quota', 429),
    ]);
    await expect(gateway.generate(request())).rejects.toMatchObject({
      code: ErrorCode.AI_UNAVAILABLE,
    });
    expect(quota.total('ai:quota:')).toBe(0);
    expect(quota.total('ai:budget:')).toBe(0);
  });

  it('key sai (400, 403) thì dừng ngay, không thử lại', async () => {
    const { gateway, provider } = setup([new AiProviderError('API key not valid', 400)]);
    await expect(gateway.generate(request())).rejects.toMatchObject({
      code: ErrorCode.AI_UNAVAILABLE,
    });
    expect(provider.calls).toEqual(['main']);
  });

  it('học viên hết lượt thì báo AI_QUOTA_EXCEEDED, không gọi model', async () => {
    const { gateway, provider, quota } = setup([OK, OK, OK]);
    await gateway.generate(request({ userDailyLimit: 2 }));
    await gateway.generate(request({ userDailyLimit: 2 }));
    await expect(gateway.generate(request({ userDailyLimit: 2 }))).rejects.toMatchObject({
      code: ErrorCode.AI_QUOTA_EXCEEDED,
      details: { limit: 2 },
    });
    expect(provider.calls).toHaveLength(2);
    expect(quota.total('ai:budget:')).toBe(2);
  });

  it('chỉ dùng phần ngân sách chung được chia; hết thì trả lại lượt của học viên', async () => {
    // Ngân sách 3 lượt, giải thích được 70% → 2 lượt
    const { gateway, quota } = setup([OK, OK, OK], 3);
    await gateway.generate(request({ budgetPercent: 70 }));
    await gateway.generate(request({ budgetPercent: 70 }));
    await expect(gateway.generate(request({ budgetPercent: 70 }))).rejects.toMatchObject({
      code: ErrorCode.AI_UNAVAILABLE,
    });
    expect(quota.total('ai:quota:')).toBe(2);
  });

  it('đếm lượt hôm nay theo từng tính năng; lượt thất bại được hoàn cả ở bộ đếm tính năng', async () => {
    const failure = new AiProviderError('lỗi', 500);
    const { gateway } = setup([OK, OK, failure, failure, failure, failure]);
    await gateway.generate(request());
    await gateway.generate(request({ feature: AiFeature.SW_GRADING }));
    await expect(gateway.generate(request({ feature: AiFeature.SW_GRADING }))).rejects.toThrow();

    await expect(gateway.today()).resolves.toMatchObject({
      used: 2,
      byFeature: { [AiFeature.EXPLANATION]: 1, [AiFeature.SW_GRADING]: 1 },
    });
  });
});

describe('AiGateway.embed', () => {
  const vector = (): number[] => new Array<number>(EMBEDDING_DIMENSIONS).fill(0.1);
  const items = [{ title: 'a', text: 'một' }, { text: 'hai' }];

  it('trả đủ vector, đếm theo số đoạn và không trừ ngân sách sinh nội dung', async () => {
    const { gateway, provider, quota, statuses } = setup([]);
    provider.embedReplies = [[vector(), vector()]];
    const vectors = await gateway.embed({ kind: 'document', items, userId: null });
    expect(vectors).toHaveLength(2);
    expect(statuses()).toEqual([AiCallStatus.SUCCESS]);
    expect(quota.total('ai:embedding:')).toBe(2);
    await expect(gateway.today()).resolves.toMatchObject({
      used: 0,
      embedding: { used: 2, limit: 900 },
    });
    expect(quota.total('ai:budget:')).toBe(0);
  });

  it('không có đoạn nào thì không gọi model', async () => {
    const { gateway, provider } = setup([]);
    await expect(gateway.embed({ kind: 'query', items: [], userId: null })).resolves.toEqual([]);
    expect(provider.calls).toEqual([]);
  });

  it('lỗi tạm thời thì thử lại', async () => {
    const { gateway, provider } = setup([]);
    provider.embedReplies = [new AiProviderError('busy', 503), [vector(), vector()]];
    await expect(gateway.embed({ kind: 'document', items, userId: null })).resolves.toHaveLength(2);
    expect(provider.calls).toHaveLength(2);
  });

  it('hết lượt (429) thì dừng ngay và trả lại lượt', async () => {
    const { gateway, provider, quota } = setup([]);
    provider.embedReplies = [new AiProviderError('quota', 429)];
    await expect(gateway.embed({ kind: 'document', items, userId: null })).rejects.toMatchObject({
      code: ErrorCode.AI_UNAVAILABLE,
    });
    expect(provider.calls).toHaveLength(1);
    expect(quota.total('ai:embedding:')).toBe(0);
  });

  it('quá hạn mức vector trong ngày thì không gọi model và không trừ lượt', async () => {
    const { gateway, provider, quota } = setup([]);
    const many = Array.from({ length: 901 }, () => ({ text: 'a' }));
    await expect(
      gateway.embed({ kind: 'document', items: many, userId: null }),
    ).rejects.toMatchObject({ code: ErrorCode.AI_UNAVAILABLE });
    expect(provider.calls).toEqual([]);
    expect(quota.total('ai:embedding:')).toBe(0);
  });

  it('mức riêng (dailyCap) chỉ chặn nơi gọi đó, nơi khác vẫn dùng tới hạn mức chung', async () => {
    const { gateway, provider } = setup([]);
    provider.embedReplies = [[vector(), vector()]];
    await expect(
      gateway.embed({ kind: 'document', items, userId: null, dailyCap: 1 }),
    ).rejects.toMatchObject({ code: ErrorCode.AI_UNAVAILABLE });
    await expect(gateway.embed({ kind: 'document', items, userId: null })).resolves.toHaveLength(2);
  });

  it('model gộp nhiều đoạn thành một vector thì báo lỗi, không lưu nhầm', async () => {
    const { gateway, provider, statuses } = setup([]);
    provider.embedReplies = [[vector()]];
    await expect(gateway.embed({ kind: 'document', items, userId: null })).rejects.toThrow();
    expect(statuses()).toEqual([AiCallStatus.INVALID_OUTPUT]);
  });
});

describe('AiGateway.stream (chatbot)', () => {
  type Script = ScriptedProvider['streams'];

  function setupStream(streams: Script) {
    const context = setup([]);
    context.provider.streams = streams;
    const abort = new AbortController();
    const received: string[] = [];
    const run = (overrides: Partial<AiStreamRequest> = {}) =>
      context.gateway.stream({
        feature: AiFeature.CHAT,
        userId: 'student-1',
        systemInstruction: 'system',
        messages: [{ role: 'user', text: 'hỏi' }],
        signal: abort.signal,
        onText: (text) => received.push(text),
        fake: () => 'mẫu',
        ...overrides,
      });
    return { ...context, abort, received, run };
  }

  it('phát từng đoạn đúng thứ tự, ghép lại bằng nội dung trả về', async () => {
    const { run, received, statuses } = setupStream([['Xin ', 'chào ', 'em']]);
    await expect(run()).resolves.toEqual({ status: 'done', text: 'Xin chào em', model: 'main' });
    expect(received).toEqual(['Xin ', 'chào ', 'em']);
    expect(statuses()).toEqual([AiCallStatus.SUCCESS]);
  });

  it('chưa có chữ: 429 thì đổi model, lỗi tạm thời hoặc trả rỗng thì thử lại', async () => {
    const quota = setupStream([[new AiProviderError('quota', 429)], ['ok']]);
    await expect(quota.run()).resolves.toMatchObject({ status: 'done', model: 'backup' });
    const busy = setupStream([[new AiProviderError('busy', 503)], [''], ['ok']]);
    await expect(busy.run()).resolves.toMatchObject({ status: 'done', model: 'backup' });
    expect(busy.provider.calls).toEqual(['main', 'main', 'backup']);
    expect(busy.statuses()).toEqual([
      AiCallStatus.FAILED,
      AiCallStatus.INVALID_OUTPUT,
      AiCallStatus.SUCCESS,
    ]);
  });

  it('đã có chữ rồi lỗi: giữ phần đã có, không nối bằng model khác', async () => {
    const { run, provider } = setupStream([['Một nửa', new AiProviderError('busy', 503)], ['x']]);
    await expect(run()).resolves.toEqual({ status: 'incomplete', text: 'Một nửa', model: 'main' });
    expect(provider.calls).toEqual(['main']);
  });

  it('chạm giới hạn độ dài: chưa hoàn chỉnh', async () => {
    const { run } = setupStream([['dài', { text: '', truncated: true }]]);
    await expect(run()).resolves.toMatchObject({ status: 'incomplete', text: 'dài' });
  });

  it('mọi model đều lỗi: AI_UNAVAILABLE', async () => {
    const { run } = setupStream([]);
    await expect(run()).rejects.toMatchObject({ code: ErrorCode.AI_UNAVAILABLE });
  });

  it('hủy khi model đang treo: dừng ngay, giữ phần đã có', async () => {
    const { run, abort } = setupStream([['Đang ', 'hang']]);
    const result = run({ onText: () => setTimeout(() => abort.abort(), 5) });
    await expect(result).resolves.toEqual({ status: 'stopped', text: 'Đang ', model: 'main' });
  });

  it('hủy trước khi gọi: không gọi model', async () => {
    const { run, abort, provider } = setupStream([['x']]);
    abort.abort();
    await expect(run()).resolves.toEqual({ status: 'stopped', text: '', model: null });
    expect(provider.calls).toEqual([]);
  });

  it('quá 15 giây chưa có chữ thì đổi model, quá 30 giây thì báo lỗi', async () => {
    vi.useFakeTimers();
    try {
      const { run, provider } = setupStream([['hang'], ['hang'], ['x']]);
      const failed = expect(run()).rejects.toMatchObject({ code: ErrorCode.AI_UNAVAILABLE });
      await vi.advanceTimersByTimeAsync(30_000);
      await failed;
      expect(provider.calls).toEqual(['main', 'backup']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('quá 90 giây cả câu: chưa hoàn chỉnh', async () => {
    vi.useFakeTimers();
    try {
      const { run } = setupStream([['Đầu câu', 'hang']]);
      const result = run();
      await vi.advanceTimersByTimeAsync(90_000);
      await expect(result).resolves.toMatchObject({ status: 'incomplete', text: 'Đầu câu' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('giữ lượt: hết lượt thì chặn, trả lại nhiều lần chỉ tính một', async () => {
    const { gateway, quota } = setupStream([]);
    const scope = { feature: AiFeature.CHAT, userId: 'student-1', userDailyLimit: 1 };
    const reservation = await gateway.reserve(scope);
    await expect(gateway.reserve(scope)).rejects.toMatchObject({
      code: ErrorCode.AI_QUOTA_EXCEEDED,
    });
    await reservation.release();
    await reservation.release();
    expect(quota.total('ai:quota:')).toBe(0);
    expect(quota.total('ai:budget:')).toBe(0);
  });
});

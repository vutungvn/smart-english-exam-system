import { describe, expect, it } from 'vitest';
import type {
  AbilitySkill,
  AbilityStats,
  AbilityTrend,
  AiAnalysisLatest,
  AiAnalysisView,
  Skill,
} from '@/api/generated';
import {
  analyzeAction,
  dashboardCardKind,
  dataProgress,
  displayStats,
  firstSentence,
  hasNoData,
  itemScope,
  radarPoints,
  rateText,
  sourceLabel,
  trendText,
  type AnalyzeActionKind,
} from './analysis-meta';

const NO_TREND: AbilityTrend = {
  direction: 'INSUFFICIENT_DATA',
  recent: null,
  previous: null,
  delta: null,
};

const skill = (name: Skill, over: Partial<AbilitySkill> = {}): AbilitySkill => ({
  skill: name,
  dataStatus: 'NONE',
  samples: 0,
  rate: null,
  pending: 0,
  skipped: 0,
  skipRate: null,
  highSkip: false,
  trend: NO_TREND,
  ...over,
});

function stats(over: Partial<AbilityStats> = {}): AbilityStats {
  return {
    window: {
      from: '2026-09-24T00:00:00Z',
      recentFrom: '2026-11-23T00:00:00Z',
      to: '2026-12-23T00:00:00Z',
    },
    enoughData: true,
    skills: [
      skill('LISTENING'),
      skill('READING', { dataStatus: 'ENOUGH', samples: 20, rate: 25 }),
      skill('SPEAKING'),
      skill('WRITING', { dataStatus: 'LOW', samples: 2, rate: 40 }),
    ],
    parts: [],
    difficulties: [],
    foundationGaps: [],
    topics: [],
    openParts: [],
    criteria: [],
    weaknesses: [],
    strengths: [],
    thresholds: {
      windowDays: 90,
      recentDays: 30,
      minTopicQuestions: 5,
      weakAccuracy: 80,
      strongAccuracy: 90,
      minOpenScored: 3,
      openWeakPercent: 60,
      openStrongPercent: 80,
      severeGap: 30,
      trendDelta: 5,
      enoughChoiceQuestions: 20,
      highSkipPercent: 30,
      minSkipChoiceQuestions: 10,
    },
    ...over,
  };
}

const analysis = (over: Partial<AiAnalysisView> = {}): AiAnalysisView => ({
  id: 'a1',
  status: 'DONE',
  source: 'AI',
  fallbackReason: null,
  content: { summary: 'Tóm tắt.', weaknesses: [], strengths: '', notes: [] },
  stats: stats({ enoughData: true }),
  model: 'gemini',
  createdAt: '2026-12-23T07:00:00Z',
  completedAt: '2026-12-23T07:00:05Z',
  ...over,
});

const latest = (over: Partial<AiAnalysisLatest> = {}): AiAnalysisLatest => ({
  analysis: analysis(),
  statsChanged: false,
  quota: { limit: 3, used: 1, remaining: 2, resetAt: '2026-12-23T08:00:00Z' },
  ...over,
});

describe('displayStats', () => {
  it('có lần phân tích thì dùng số liệu đã chụp, chưa có thì dùng số liệu hiện tại', () => {
    const snapshot = stats({ enoughData: true });
    const current = stats({ enoughData: false });
    expect(displayStats(analysis({ stats: snapshot }), current)).toBe(snapshot);
    expect(displayStats(null, current)).toBe(current);
    expect(displayStats(undefined, undefined)).toBeUndefined();
  });

  it('đếm số đã có so với điều kiện đủ dữ liệu; chưa làm kỹ năng nào là không có dữ liệu', () => {
    expect(dataProgress(stats())).toEqual({ choice: 20, open: 2, needChoice: 20, needOpen: 3 });
    expect(hasNoData(stats())).toBe(false);
    expect(
      hasNoData(
        stats({
          skills: (['LISTENING', 'READING', 'SPEAKING', 'WRITING'] as const).map((s) => skill(s)),
        }),
      ),
    ).toBe(true);
  });
});

describe('analyzeAction', () => {
  const kindOf = (input: Partial<Parameters<typeof analyzeAction>[0]>): AnalyzeActionKind =>
    analyzeAction({ canCreate: true, latest: latest(), enoughData: true, ...input }).kind;

  it('không có quyền thêm: ẩn nút', () => {
    expect(kindOf({ canCreate: false })).toBe('HIDDEN');
  });

  it('đang chạy: khóa nút, kể cả khi chưa đủ dữ liệu', () => {
    const pending = latest({
      analysis: analysis({ status: 'PENDING', content: null, source: null }),
    });
    const action = analyzeAction({ canCreate: true, latest: pending, enoughData: false });
    expect(action).toEqual({ kind: 'PENDING', label: 'Đang phân tích…', disabled: true });
  });

  it('chưa đủ dữ liệu: khóa nút', () => {
    expect(analyzeAction({ canCreate: true, latest: latest(), enoughData: false }).disabled).toBe(
      true,
    );
    expect(kindOf({ enoughData: false })).toBe('NOT_ENOUGH_DATA');
  });

  it('kết quả AI còn đúng số liệu: vẫn bấm được dù hết lượt (máy chủ trả kết quả cũ)', () => {
    const noQuota = latest({ quota: { limit: 3, used: 3, remaining: 0, resetAt: '' } });
    expect(analyzeAction({ canCreate: true, latest: noQuota, enoughData: true })).toMatchObject({
      kind: 'UP_TO_DATE',
      disabled: false,
    });
  });

  it('số liệu đã đổi: phân tích lại; hết lượt thì khóa', () => {
    expect(kindOf({ latest: latest({ statsChanged: true }) })).toBe('STATS_CHANGED');
    const noQuota = latest({
      statsChanged: true,
      quota: { limit: 3, used: 3, remaining: 0, resetAt: '' },
    });
    expect(analyzeAction({ canCreate: true, latest: noQuota, enoughData: true })).toMatchObject({
      kind: 'NO_QUOTA',
      disabled: true,
    });
  });

  it('chưa có lần nào: phân tích lần đầu; lần trước theo quy tắc: thử lại với AI', () => {
    expect(kindOf({ latest: latest({ analysis: null }) })).toBe('FIRST');
    const rule = latest({ analysis: analysis({ source: 'RULE', fallbackReason: 'AI_ERROR' }) });
    expect(analyzeAction({ canCreate: true, latest: rule, enoughData: true })).toMatchObject({
      kind: 'RETRY_AI',
      label: 'Thử lại với AI',
    });
  });

  it('chưa biết đủ dữ liệu hay chưa: để máy chủ quyết định', () => {
    expect(kindOf({ enoughData: undefined, latest: latest({ analysis: null }) })).toBe('FIRST');
  });
});

describe('sourceLabel', () => {
  it('nguồn AI, theo quy tắc kèm lý do dễ hiểu', () => {
    expect(sourceLabel({ source: 'AI', fallbackReason: null })).toBe('Nhận xét bởi AI');
    expect(sourceLabel({ source: 'RULE', fallbackReason: 'AI_BUDGET_EXHAUSTED' })).toBe(
      'Lời khuyên theo quy tắc · Hệ thống tạm hết lượt AI hôm nay',
    );
    expect(sourceLabel({ source: 'RULE', fallbackReason: 'USER_QUOTA_EXCEEDED' })).toBe(
      'Lời khuyên theo quy tắc · Bạn đã hết lượt phân tích bằng AI hôm nay',
    );
  });
});

describe('radarPoints, rateText, trendText', () => {
  it('kỹ năng chưa làm không vẽ (null, không thành 0); ít dữ liệu có nhãn', () => {
    expect(radarPoints(stats().skills)).toEqual([
      { skill: 'LISTENING', label: 'Listening', value: null, note: 'Chưa làm', lowData: false },
      { skill: 'READING', label: 'Reading', value: 25, note: null, lowData: false },
      { skill: 'SPEAKING', label: 'Speaking', value: null, note: 'Chưa làm', lowData: false },
      { skill: 'WRITING', label: 'Writing', value: 40, note: 'Ít dữ liệu', lowData: true },
    ]);
  });

  it('trắc nghiệm là % đúng, Speaking/Writing là % điểm', () => {
    expect(rateText('READING', 62.5)).toBe('Đúng 62.5%');
    expect(rateText('WRITING', 40)).toBe('Đạt 40% điểm');
  });

  it('xu hướng chỉ khi tăng hoặc giảm rõ', () => {
    expect(trendText({ direction: 'DECLINING', recent: 20, previous: 100, delta: -80 })).toBe(
      'giảm 80 điểm % trong 30 ngày gần đây',
    );
    expect(trendText({ direction: 'STABLE', recent: 50, previous: 52, delta: -2 })).toBeNull();
    expect(trendText(NO_TREND)).toBeNull();
  });
});

describe('itemScope', () => {
  it('chủ đề theo các Part, dạng câu theo Part, tiêu chí', () => {
    expect(itemScope({ kind: 'TOPIC', skill: 'READING', part: null, parts: [5, 6] })).toBe(
      'Reading · Part 5, 6',
    );
    expect(itemScope({ kind: 'OPEN_PART', skill: 'WRITING', part: 3, parts: [] })).toBe(
      'Writing · Part 3',
    );
    expect(itemScope({ kind: 'CRITERION', skill: 'SPEAKING', part: null, parts: [] })).toBe(
      'Speaking · Tiêu chí',
    );
  });
});

describe('dashboardCardKind, firstSentence', () => {
  it('đã phân tích, đang chạy, mời phân tích, chưa đủ dữ liệu', () => {
    expect(dashboardCardKind(latest(), true)).toBe('ANALYZED');
    expect(
      dashboardCardKind(latest({ analysis: analysis({ status: 'PENDING', content: null }) }), true),
    ).toBe('PENDING');
    expect(dashboardCardKind(latest({ analysis: null }), true)).toBe('INVITE');
    expect(dashboardCardKind(latest({ analysis: null }), undefined)).toBe('INVITE');
    expect(dashboardCardKind(latest({ analysis: null }), false)).toBe('LOCKED');
  });

  it('câu đầu của nhận xét, bỏ nhãn dữ liệu mẫu, cắt khi quá dài', () => {
    expect(firstSentence('[Dữ liệu mẫu, chưa gọi AI] Reading đúng 25%. Cần ôn lại.')).toBe(
      'Reading đúng 25%.',
    );
    expect(firstSentence('a'.repeat(300), 10)).toBe(`${'a'.repeat(9)}…`);
  });
});

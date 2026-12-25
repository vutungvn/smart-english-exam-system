import { describe, expect, it } from 'vitest';
import { Difficulty, Skill } from '../../generated/prisma/enums.js';
import type { AbilityTopic } from '../progress/ability-stats.types.js';
import {
  difficultyModeOf,
  practiceTitle,
  suggestTopics,
  topicLabel,
  vietnamDay,
} from './practice-rules.js';
import {
  questionTotal,
  rankUnits,
  selectPractice,
  splitCount,
  type PracticeUnit,
  type QuestionHistory,
} from './practice-selection.js';

const T1 = 'topic-1';
const T2 = 'topic-2';

function single(key: string, overrides: Partial<PracticeUnit> = {}): PracticeUnit {
  return {
    key,
    skill: Skill.READING,
    part: 5,
    difficulty: Difficulty.MEDIUM,
    questionIds: [key],
    topicIds: [T1],
    ...overrides,
  };
}

function group(key: string, size: number, overrides: Partial<PracticeUnit> = {}): PracticeUnit {
  return single(key, {
    part: 7,
    questionIds: Array.from({ length: size }, (_, index) => `${key}-q${index + 1}`),
    ...overrides,
  });
}

const at = (day: number) => new Date(Date.UTC(2026, 11, day));
const history = (entries: [string, boolean, number][]) =>
  new Map<string, QuestionHistory>(
    entries.map(([id, correct, day]) => [id, { correct, answeredAt: at(day) }]),
  );
const byKey = (unit: PracticeUnit) => Number(unit.key.replace(/\D/g, '')) || 0;
const keys = (units: PracticeUnit[]) => units.map((unit) => unit.key);

describe('rankUnits', () => {
  it('chưa làm trước, rồi sai hoặc bỏ trống, rồi đúng (làm lâu nhất trước)', () => {
    const units = ['u1', 'u2', 'u3', 'u4'].map((key) => single(key));
    const seen = history([
      ['u1', true, 20],
      ['u2', false, 21],
      ['u4', true, 10],
    ]);
    expect(keys(rankUnits(units, seen, 'MIXED', byKey))).toEqual(['u3', 'u2', 'u4', 'u1']);
  });

  it('cùng mức lịch sử thì theo độ khó: yếu nặng ưu tiên Dễ/Trung bình, yếu vừa ưu tiên Trung bình/Khó', () => {
    const units = [
      single('u1', { difficulty: Difficulty.HARD }),
      single('u2', { difficulty: Difficulty.EASY }),
      single('u3', { difficulty: Difficulty.MEDIUM }),
    ];
    const none = new Map<string, QuestionHistory>();
    expect(keys(rankUnits(units, none, 'EASIER', byKey))).toEqual(['u2', 'u3', 'u1']);
    expect(keys(rankUnits(units, none, 'HARDER', byKey))).toEqual(['u1', 'u3', 'u2']);
    expect(keys(rankUnits(units, none, 'MIXED', byKey))).toEqual(['u1', 'u2', 'u3']);
  });

  it('lịch sử đứng trước độ khó: câu chưa làm Khó vẫn trước câu đã sai Dễ', () => {
    const units = [
      single('u1', { difficulty: Difficulty.EASY }),
      single('u2', { difficulty: Difficulty.HARD }),
    ];
    const seen = history([['u1', false, 5]]);
    expect(keys(rankUnits(units, seen, 'EASIER', byKey))).toEqual(['u2', 'u1']);
  });
});

describe('splitCount', () => {
  it('chia đều, dư cho chủ đề chọn trước', () => {
    expect(splitCount(10, 1)).toEqual([10]);
    expect(splitCount(10, 3)).toEqual([4, 3, 3]);
    expect(splitCount(20, 3)).toEqual([7, 7, 6]);
    expect(splitCount(10, 0)).toEqual([]);
  });
});

describe('selectPractice', () => {
  const none = new Map<string, QuestionHistory>();

  it('lấy đúng số câu, ưu tiên câu chưa làm', () => {
    const units = Array.from({ length: 15 }, (_, i) => single(`u${i + 1}`));
    const seen = history(
      Array.from({ length: 10 }, (_, i): [string, boolean, number] => [`u${i + 1}`, true, i + 1]),
    );
    const picked = selectPractice({
      topics: [{ topicId: T1, mode: 'MIXED' }],
      units,
      history: seen,
      count: 10,
      tiebreak: byKey,
    });
    expect(questionTotal(picked)).toBe(10);
    // 5 câu chưa làm trước, rồi 5 câu đúng làm lâu nhất
    expect(keys(picked)).toEqual(['u11', 'u12', 'u13', 'u14', 'u15', 'u1', 'u2', 'u3', 'u4', 'u5']);
  });

  it('nhóm lấy nguyên nhóm, không vừa phần còn lại thì bỏ qua, không bao giờ vượt số câu', () => {
    const units = [group('g1', 4), group('g2', 5), group('g3', 3), group('g4', 2)];
    const picked = selectPractice({
      topics: [{ topicId: T1, mode: 'MIXED' }],
      units,
      history: none,
      count: 10,
      tiebreak: byKey,
    });
    // g1 (4) + g2 (5) = 9; g3 (3) không vừa; không có nhóm 1 câu
    expect(keys(picked)).toEqual(['g1', 'g2']);
    expect(questionTotal(picked)).toBe(9);
  });

  it('chia đều giữa các chủ đề, chủ đề thiếu câu thì phần thiếu chuyển sang chủ đề còn lại', () => {
    const units = [
      ...Array.from({ length: 2 }, (_, i) => single(`a${i + 1}`, { topicIds: [T1] })),
      ...Array.from({ length: 12 }, (_, i) =>
        single(`b${i + 1}`, { topicIds: [T2], part: 6, skill: Skill.READING }),
      ),
    ];
    const picked = selectPractice({
      topics: [
        { topicId: T1, mode: 'MIXED' },
        { topicId: T2, mode: 'MIXED' },
      ],
      units,
      history: none,
      count: 10,
      tiebreak: byKey,
    });
    expect(questionTotal(picked)).toBe(10);
    expect(picked.filter((unit) => unit.topicIds.includes(T1))).toHaveLength(2);
    expect(picked.filter((unit) => unit.topicIds.includes(T2))).toHaveLength(8);
  });

  it('một đơn vị thuộc hai chủ đề chỉ được chọn một lần', () => {
    const shared = single('s1', { topicIds: [T1, T2] });
    const picked = selectPractice({
      topics: [
        { topicId: T1, mode: 'MIXED' },
        { topicId: T2, mode: 'MIXED' },
      ],
      units: [shared, single('a1', { topicIds: [T1] })],
      history: none,
      count: 10,
      tiebreak: byKey,
    });
    expect(keys(picked).sort()).toEqual(['a1', 's1']);
  });

  it('sắp theo Part như đề thật: Listening trước Reading, Part nhỏ trước', () => {
    const units = [
      single('r7', { part: 7 }),
      single('r5', { part: 5 }),
      single('l2', { skill: Skill.LISTENING, part: 2 }),
    ];
    const picked = selectPractice({
      topics: [{ topicId: T1, mode: 'MIXED' }],
      units,
      history: none,
      count: 10,
      tiebreak: byKey,
    });
    expect(keys(picked)).toEqual(['l2', 'r5', 'r7']);
  });

  it('không có câu nào thì trả rỗng', () => {
    expect(
      selectPractice({
        topics: [{ topicId: T1, mode: 'MIXED' }],
        units: [],
        history: none,
        count: 10,
      }),
    ).toEqual([]);
  });
});

function abilityTopic(overrides: Partial<AbilityTopic>): AbilityTopic {
  return {
    topicId: T1,
    name: 'P5/P6 – Từ loại',
    skill: Skill.READING,
    parts: [5, 6],
    total: 10,
    correct: 5,
    wrong: 5,
    skipped: 0,
    accuracy: 50,
    assessment: 'WEAK',
    severity: 'MODERATE',
    trend: { direction: 'STABLE', recent: null, previous: null, delta: null },
    ...overrides,
  };
}

describe('suggestTopics', () => {
  const all = () => true;

  it('chủ đề yếu: hụt ngưỡng nhiều trước, rồi nhiều câu hơn, rồi đang giảm; bỏ Speaking/Writing', () => {
    const topics = [
      abilityTopic({ topicId: 'a', accuracy: 70, total: 10 }),
      abilityTopic({ topicId: 'b', accuracy: 40, total: 10, severity: 'SEVERE' }),
      abilityTopic({ topicId: 'c', accuracy: 70, total: 20 }),
      abilityTopic({
        topicId: 'd',
        accuracy: 70,
        total: 20,
        trend: { direction: 'DECLINING', recent: 60, previous: 80, delta: -20 },
      }),
      abilityTopic({ topicId: 'e', accuracy: 95, assessment: 'STRONG', severity: null }),
      abilityTopic({ topicId: 'w', skill: Skill.WRITING, accuracy: 10 }),
    ];
    const result = suggestTopics(topics, all);
    expect(result.map((item) => item.topic.topicId)).toEqual(['b', 'd', 'c', 'a']);
    expect(result.every((item) => item.reason === 'WEAK')).toBe(true);
  });

  it('bỏ chủ đề không còn câu đang dùng', () => {
    const topics = [abilityTopic({ topicId: 'a' }), abilityTopic({ topicId: 'b' })];
    expect(suggestTopics(topics, (id) => id === 'b').map((item) => item.topic.topicId)).toEqual([
      'b',
    ]);
  });

  it('không có chủ đề yếu thì gợi ý chủ đề chưa đủ mẫu', () => {
    const topics = [
      abilityTopic({ topicId: 'a', assessment: 'OK', severity: null, accuracy: 85 }),
      abilityTopic({ topicId: 'b', assessment: 'INSUFFICIENT_DATA', severity: null, total: 3 }),
    ];
    const result = suggestTopics(topics, all);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ reason: 'INSUFFICIENT_DATA', topic: { topicId: 'b' } });
  });

  it('tối đa 5 gợi ý', () => {
    const topics = Array.from({ length: 8 }, (_, i) => abilityTopic({ topicId: `t${i}` }));
    expect(suggestTopics(topics, all)).toHaveLength(5);
  });
});

describe('difficultyModeOf', () => {
  const noGap = new Set<Skill>();
  it('yếu nặng hoặc hổng nền: dễ hơn · yếu vừa: khó hơn · còn lại: trộn', () => {
    expect(difficultyModeOf(abilityTopic({ severity: 'SEVERE' }), noGap)).toBe('EASIER');
    expect(difficultyModeOf(abilityTopic({}), new Set([Skill.READING]))).toBe('EASIER');
    expect(difficultyModeOf(abilityTopic({}), noGap)).toBe('HARDER');
    expect(difficultyModeOf(abilityTopic({ assessment: 'OK', severity: null }), noGap)).toBe(
      'MIXED',
    );
    expect(difficultyModeOf(undefined, noGap)).toBe('MIXED');
  });
});

describe('practiceTitle', () => {
  it('Part có câu trong bộ + tên chủ đề bỏ tiền tố', () => {
    expect(topicLabel('P5/P6 – Từ loại')).toBe('Từ loại');
    expect(topicLabel('P3/P4 – Chi tiết')).toBe('Chi tiết');
    expect(topicLabel('Từ vựng')).toBe('Từ vựng');
    expect(practiceTitle([{ name: 'P5/P6 – Từ loại', parts: [5, 5] }])).toBe(
      'Luyện tập: Part 5 – Từ loại',
    );
    expect(
      practiceTitle([
        { name: 'P5/P6 – Thì & dạng động từ', parts: [6, 5] },
        { name: 'P7 – Chi tiết', parts: [7] },
      ]),
    ).toBe('Luyện tập: Part 5/6 – Thì & dạng động từ, Part 7 – Chi tiết');
  });
});

describe('vietnamDay', () => {
  it('ngày theo giờ Việt Nam (UTC+7)', () => {
    // 23:30 UTC ngày 23 = 6:30 sáng 24/12 giờ VN
    const { from, resetAt } = vietnamDay(new Date('2026-12-23T23:30:00Z'));
    expect(from.toISOString()).toBe('2026-12-23T17:00:00.000Z');
    expect(resetAt.toISOString()).toBe('2026-12-24T17:00:00.000Z');
    // 16:59 UTC ngày 23 vẫn là ngày 23 giờ VN
    expect(vietnamDay(new Date('2026-12-23T16:59:00Z')).from.toISOString()).toBe(
      '2026-12-22T17:00:00.000Z',
    );
  });
});

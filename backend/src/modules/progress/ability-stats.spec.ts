import { describe, expect, it } from 'vitest';
import { Difficulty, Skill } from '../../generated/prisma/enums.js';
import {
  abilityWindow,
  buildAbilityStats,
  criterionRate,
  dataStatusOf,
  foundationGaps,
  hasEnoughData,
  judge,
  mergeCriteria,
  OPEN_RULE,
  openRate,
  rankStrengths,
  rankWeaknesses,
  skipStat,
  TOPIC_RULE,
  toItem,
  trendOf,
  type AbilityItem,
  type ChoiceRow,
  type OpenAnswerRow,
  type Trend,
} from './ability-stats.js';
import type { TopicInfo } from './progress-stats.js';

const { LISTENING, READING, SPEAKING, WRITING } = Skill;
const { EASY, MEDIUM, HARD } = Difficulty;
const NOW = new Date('2026-12-19T00:00:00Z');
const WINDOW = abilityWindow(NOW);

/** Nhóm câu trắc nghiệm: correct đúng, wrong sai, còn lại bỏ trống */
const choice = (over: Partial<ChoiceRow> & Pick<ChoiceRow, 'total' | 'correct'>): ChoiceRow => ({
  skill: READING,
  part: 5,
  topicId: 't1',
  difficulty: MEDIUM,
  recent: true,
  wrong: over.total - over.correct,
  ...over,
});

const scored = (
  skill: Skill,
  part: number,
  score: number,
  criteria: Record<string, number> | null = null,
  recent = true,
): OpenAnswerRow => ({ skill, part, recent, status: 'SCORED', score, criteria });

const topicInfo = (id: string, skill: Skill = READING, parts = [5]): TopicInfo => ({
  id,
  name: `Chủ đề ${id}`,
  skill,
  parts,
});

const noTrend: Trend = {
  direction: 'INSUFFICIENT_DATA',
  recent: null,
  previous: null,
  delta: null,
};
const item = (over: Partial<AbilityItem> & Pick<AbilityItem, 'rate'>): AbilityItem =>
  toItem(
    {
      kind: 'TOPIC',
      skill: READING,
      part: null,
      parts: [5],
      topicId: 't',
      criterion: null,
      name: 'x',
      samples: 10,
      trend: noTrend,
      ...over,
    },
    over.rate,
    over.threshold ?? 80,
    over.severity ?? null,
  );

describe('khoảng thời gian', () => {
  it('90 ngày gần nhất, kỳ gần đây 30 ngày', () => {
    expect(WINDOW.from.toISOString()).toBe('2026-09-20T00:00:00.000Z');
    expect(WINDOW.recentFrom.toISOString()).toBe('2026-11-19T00:00:00.000Z');
    expect(WINDOW.to).toBe(NOW);
  });
});

describe('judge: ngưỡng yếu, mạnh, mức độ', () => {
  it('chủ đề: 79,9% yếu, 80% không yếu; 90% mạnh', () => {
    expect(judge(79.9, 5, TOPIC_RULE)).toEqual({ assessment: 'WEAK', severity: 'MODERATE' });
    expect(judge(80, 5, TOPIC_RULE)).toEqual({ assessment: 'OK', severity: null });
    expect(judge(89.9, 5, TOPIC_RULE).assessment).toBe('OK');
    expect(judge(90, 5, TOPIC_RULE).assessment).toBe('STRONG');
  });

  it('chủ đề: 4 lượt câu chưa đủ căn cứ, 5 lượt câu thì xét', () => {
    expect(judge(0, 4, TOPIC_RULE)).toEqual({ assessment: 'INSUFFICIENT_DATA', severity: null });
    expect(judge(0, 5, TOPIC_RULE).assessment).toBe('WEAK');
    expect(judge(null, 10, TOPIC_RULE).assessment).toBe('INSUFFICIENT_DATA');
  });

  it('chủ đề: nặng khi đúng dưới 50%', () => {
    expect(judge(49.9, 5, TOPIC_RULE).severity).toBe('SEVERE');
    expect(judge(50, 5, TOPIC_RULE).severity).toBe('MODERATE');
  });

  it('Speaking/Writing: 3 câu, dưới 60% yếu, từ 80% mạnh', () => {
    expect(judge(59.9, 3, OPEN_RULE).assessment).toBe('WEAK');
    expect(judge(60, 3, OPEN_RULE).assessment).toBe('OK');
    expect(judge(80, 3, OPEN_RULE).assessment).toBe('STRONG');
    expect(judge(10, 2, OPEN_RULE).assessment).toBe('INSUFFICIENT_DATA');
    expect(judge(29.9, 3, OPEN_RULE).severity).toBe('SEVERE');
    expect(judge(30, 3, OPEN_RULE).severity).toBe('MODERATE');
  });
});

describe('trendOf: xu hướng hai kỳ', () => {
  const at = (rate: number, samples = 5) => ({ rate, samples });

  it('chênh ±5 điểm % là tiến bộ/giảm, nhỏ hơn là ổn định', () => {
    expect(trendOf(at(75), at(70), 5)).toEqual({
      direction: 'IMPROVING',
      recent: 75,
      previous: 70,
      delta: 5,
    });
    expect(trendOf(at(65), at(70), 5).direction).toBe('DECLINING');
    expect(trendOf(at(74.9), at(70), 5).direction).toBe('STABLE');
    expect(trendOf(at(65.1), at(70), 5).direction).toBe('STABLE');
  });

  it('một kỳ thiếu mẫu thì chưa đủ dữ liệu', () => {
    expect(trendOf(at(90, 4), at(10), 5)).toEqual({
      direction: 'INSUFFICIENT_DATA',
      recent: null,
      previous: 10,
      delta: null,
    });
    expect(trendOf(at(90), { rate: null, samples: 0 }, 5).direction).toBe('INSUFFICIENT_DATA');
  });
});

describe('Speaking/Writing: điểm, tiêu chí', () => {
  it('% điểm cộng điểm tối đa theo từng Part; bỏ trống 0 điểm, chờ chấm chưa tính', () => {
    const rows: OpenAnswerRow[] = [
      scored(WRITING, 1, 3), // 3/3
      scored(WRITING, 3, 1), // 1/5
      { skill: WRITING, part: 2, recent: true, status: 'BLANK', score: 0, criteria: null }, // 0/4
      { skill: WRITING, part: 3, recent: true, status: 'PENDING', score: null, criteria: null },
    ];
    expect(openRate(rows)).toEqual({ rate: 33.3, samples: 3 });
    expect(openRate([])).toEqual({ rate: null, samples: 0 });
  });

  it('gộp tiêu chí: giáo viên ưu tiên, thiếu thì lấy AI; bỏ khóa lạ và giá trị ngoài 0–5', () => {
    const teacher = { grammar: 2 };
    const ai = { grammar: 4, vocabulary: 3, coherence: 9, subScores: { a: 1 } };
    expect(mergeCriteria(WRITING, teacher, ai)).toEqual({ grammar: 2, vocabulary: 3 });
    expect(mergeCriteria(WRITING, {}, null)).toBeNull();
    expect(mergeCriteria(SPEAKING, null, { pronunciation: 5, subScores: {} })).toEqual({
      pronunciation: 5,
    });
  });

  it('tiêu chí: chỉ tính câu đã chấm có tiêu chí đó', () => {
    const rows: OpenAnswerRow[] = [
      scored(WRITING, 3, 2, { grammar: 2 }),
      scored(WRITING, 3, 4, { grammar: 4, vocabulary: 5 }),
      { skill: WRITING, part: 3, recent: true, status: 'BLANK', score: 0, criteria: null },
    ];
    expect(criterionRate(rows, 'grammar')).toEqual({ average: 3, rate: 60, samples: 2 });
    expect(criterionRate(rows, 'coherence')).toEqual({ average: null, rate: null, samples: 0 });
  });
});

describe('trạng thái dữ liệu, hổng nền', () => {
  it('trắc nghiệm đủ từ 20 lượt câu, Speaking/Writing từ 3 câu; chưa làm là NONE', () => {
    expect(dataStatusOf(READING, 0, 0)).toBe('NONE');
    expect(dataStatusOf(READING, 19, 19)).toBe('LOW');
    expect(dataStatusOf(LISTENING, 20, 20)).toBe('ENOUGH');
    expect(dataStatusOf(WRITING, 0, 2)).toBe('LOW'); // làm rồi nhưng đang chờ chấm
    expect(dataStatusOf(SPEAKING, 3, 3)).toBe('ENOUGH');
    expect(hasEnoughData(19, 2)).toBe(false);
    expect(hasEnoughData(20, 0)).toBe(true);
    expect(hasEnoughData(0, 3)).toBe(true);
  });

  it('hổng nền: đủ 5 lượt câu Dễ và đúng dưới 80%', () => {
    expect(foundationGaps([choice({ difficulty: EASY, total: 5, correct: 3 })])).toHaveLength(1);
    expect(foundationGaps([choice({ difficulty: EASY, total: 4, correct: 0 })])).toHaveLength(0);
    expect(foundationGaps([choice({ difficulty: EASY, total: 5, correct: 4 })])).toHaveLength(0);
    expect(foundationGaps([choice({ difficulty: HARD, total: 9, correct: 0 })])).toHaveLength(0);
  });
});

describe('xếp điểm yếu, điểm mạnh', () => {
  it('hụt nhiều nhất trước, rồi nhiều câu hơn, rồi xu hướng giảm; tối đa 5', () => {
    const declining: Trend = { direction: 'DECLINING', recent: 40, previous: 60, delta: -20 };
    const ranked = rankWeaknesses([
      item({ name: 'a', rate: 70 }),
      item({ name: 'b', rate: 40 }),
      item({ name: 'c', rate: 70, samples: 20 }),
      item({ name: 'd', rate: 70, trend: declining }),
      item({ name: 'e', rate: 75 }),
      item({ name: 'f', rate: 50, threshold: 60, kind: 'OPEN_PART', samples: 3 }), // hụt 10, ít câu
    ]);
    expect(ranked.map((x) => x.name)).toEqual(['b', 'c', 'd', 'a', 'f']);
    expect(ranked[0].gap).toBe(40);
  });

  it('điểm mạnh: tối đa 3 chủ đề, tổng tối đa 5, cao nhất trước', () => {
    const ranked = rankStrengths([
      item({ name: 't1', rate: 91 }),
      item({ name: 't2', rate: 99 }),
      item({ name: 't3', rate: 95 }),
      item({ name: 't4', rate: 98 }),
      item({ name: 'p', rate: 85, kind: 'OPEN_PART' }),
      item({ name: 'c', rate: 90, kind: 'CRITERION' }),
    ]);
    expect(ranked.map((x) => x.name)).toEqual(['t2', 't4', 't3', 'c', 'p']);
  });
});

describe('buildAbilityStats', () => {
  const topics = new Map([
    ['weak', topicInfo('weak')],
    ['strong', topicInfo('strong')],
    ['l2', topicInfo('l2', LISTENING, [2])],
  ]);

  it('chưa làm bài nào: đủ 4 kỹ năng ở trạng thái NONE, không có điểm yếu', () => {
    const stats = buildAbilityStats(WINDOW, [], [], new Map());
    expect(stats.enoughData).toBe(false);
    expect(stats.skills.map((s) => [s.skill, s.dataStatus])).toEqual([
      [LISTENING, 'NONE'],
      [READING, 'NONE'],
      [SPEAKING, 'NONE'],
      [WRITING, 'NONE'],
    ]);
    expect(stats.weaknesses).toEqual([]);
    expect(stats.strengths).toEqual([]);
    expect(stats.thresholds).toMatchObject({
      windowDays: 90,
      weakAccuracy: 80,
      openWeakPercent: 60,
    });
  });

  it('gộp chủ đề, dạng câu, tiêu chí yếu vào danh sách ưu tiên; có xu hướng', () => {
    const choiceRows = [
      // Chủ đề yếu: kỳ trước 4/5, kỳ gần đây 1/5 → 50%, giảm
      choice({ topicId: 'weak', total: 5, correct: 4, recent: false }),
      choice({ topicId: 'weak', total: 5, correct: 1 }),
      // Chủ đề mạnh: 10/10
      choice({ topicId: 'strong', total: 10, correct: 10, difficulty: EASY }),
      // Chủ đề chưa đủ mẫu
      choice({ topicId: 'l2', skill: LISTENING, part: 2, total: 4, correct: 0 }),
    ];
    const openRows = [1, 2, 0].map((score) =>
      scored(WRITING, 3, score, { grammar: score, vocabulary: 5, coherence: 4, task: 4 }),
    );
    const stats = buildAbilityStats(WINDOW, choiceRows, openRows, topics);

    expect(stats.enoughData).toBe(true);
    expect(stats.skills.find((s) => s.skill === READING)).toMatchObject({
      dataStatus: 'ENOUGH',
      samples: 20,
      rate: 75,
    });
    expect(stats.skills.find((s) => s.skill === LISTENING)?.dataStatus).toBe('LOW');
    expect(stats.skills.find((s) => s.skill === SPEAKING)?.dataStatus).toBe('NONE');

    const weak = stats.topics.find((t) => t.topicId === 'weak');
    expect(weak).toMatchObject({ accuracy: 50, assessment: 'WEAK', severity: 'MODERATE' });
    expect(weak?.trend).toMatchObject({ direction: 'DECLINING', recent: 20, previous: 80 });
    expect(stats.topics.find((t) => t.topicId === 'l2')?.assessment).toBe('INSUFFICIENT_DATA');

    // Writing Part 3: 3/15 = 20% → yếu nặng; tiêu chí ngữ pháp trung bình 1/5 = 20% → yếu nặng
    expect(stats.openParts[0]).toMatchObject({ part: 3, percent: 20, assessment: 'WEAK' });
    expect(stats.criteria.find((c) => c.key === 'grammar')).toMatchObject({
      average: 1,
      rate: 20,
      assessment: 'WEAK',
      severity: 'SEVERE',
    });
    expect(stats.criteria.find((c) => c.key === 'vocabulary')?.assessment).toBe('STRONG');

    expect(stats.weaknesses.map((w) => [w.kind, w.name, w.gap])).toEqual([
      ['OPEN_PART', 'Write an opinion essay', 40],
      ['CRITERION', 'Ngữ pháp', 40],
      ['TOPIC', 'Chủ đề weak', 30],
    ]);
    expect(stats.strengths.map((s) => s.name)).toEqual([
      'Chủ đề strong',
      'Từ vựng',
      'Mạch lạc, tổ chức ý',
      'Hoàn thành yêu cầu',
    ]);
    expect(stats.difficulties.map((d) => [d.skill, d.difficulty])).toEqual([
      [LISTENING, MEDIUM],
      [READING, EASY],
      [READING, MEDIUM],
    ]);
  });
});

describe('bỏ trống nhiều', () => {
  it('từ 30% và đủ mẫu (trắc nghiệm 10 lượt câu, Speaking/Writing 3 câu)', () => {
    expect(skipStat(3, 10, 10)).toEqual({ skipped: 3, skipRate: 30, highSkip: true });
    expect(skipStat(29, 100, 10)).toEqual({ skipped: 29, skipRate: 29, highSkip: false });
    expect(skipStat(9, 9, 10).highSkip).toBe(false); // chưa đủ mẫu
    expect(skipStat(0, 0, 3)).toEqual({ skipped: 0, skipRate: null, highSkip: false });
  });

  it('trắc nghiệm đếm câu bỏ trống; Speaking/Writing đếm câu bỏ trống, không tính câu chờ chấm', () => {
    const blank = (part: number): OpenAnswerRow => ({
      skill: SPEAKING,
      part,
      recent: true,
      status: 'BLANK',
      score: 0,
      criteria: null,
    });
    const stats = buildAbilityStats(
      WINDOW,
      [choice({ skill: LISTENING, part: 2, topicId: 'l2', total: 10, correct: 2, wrong: 4 })],
      [
        blank(1),
        blank(1),
        scored(SPEAKING, 1, 6),
        { skill: SPEAKING, part: 1, recent: true, status: 'PENDING', score: null, criteria: null },
      ],
      new Map([['l2', topicInfo('l2', LISTENING, [2])]]),
    );

    expect(stats.skills.find((s) => s.skill === LISTENING)).toMatchObject({
      skipped: 4,
      skipRate: 40,
      highSkip: true,
    });
    expect(stats.skills.find((s) => s.skill === READING)).toMatchObject({
      skipped: 0,
      skipRate: null,
      highSkip: false,
    });
    expect(stats.skills.find((s) => s.skill === SPEAKING)).toMatchObject({
      samples: 3,
      pending: 1,
      skipped: 2,
      skipRate: 66.7,
      highSkip: true,
    });
    expect(stats.openParts[0]).toMatchObject({ part: 1, scored: 3, blank: 2, pending: 1 });
    expect(stats.thresholds).toMatchObject({ highSkipPercent: 30, minSkipChoiceQuestions: 10 });
  });
});

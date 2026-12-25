import { Difficulty, Skill } from '../../generated/prisma/enums.js';
import { SPEAKING_CRITERIA } from '../assessments/speaking-grading.js';
import { WRITING_CRITERIA } from '../assessments/writing-grading.js';
import { openMaxScore } from '../attempts/grading/toeic-sw-conversion.js';
import type { AbilityStats } from './ability-stats.types.js';
import {
  MIN_TOPIC_QUESTIONS,
  openPartStats,
  partStats,
  percentOf,
  totalStat,
  WEAK_ACCURACY,
  type OpenScopeRow,
  type ScopeRow,
  type TopicInfo,
} from './progress-stats.js';

// ---------------------------------------------------------------
// Ngưỡng (plan phần 1, SPRINT-60): điểm yếu xác định bằng số liệu, AI chỉ diễn giải
// ---------------------------------------------------------------

/** Chỉ tính bài nộp trong ngần này ngày gần nhất (năng lực hiện tại) */
export const ABILITY_WINDOW_DAYS = 90;
/** Kỳ gần đây để so xu hướng; kỳ trước là phần còn lại của khoảng 90 ngày */
export const RECENT_DAYS = 30;

/** Trắc nghiệm: chủ đề yếu khi đủ MIN_TOPIC_QUESTIONS lượt câu và đúng dưới WEAK_ACCURACY (giữ quy tắc trang Tiến độ) */
export { MIN_TOPIC_QUESTIONS, WEAK_ACCURACY };
/** Chủ đề mạnh: đủ số câu và đúng từ mức này (%) */
export const STRONG_ACCURACY = 90;
export const STRONG_TOPIC_LIMIT = 3;

/** Speaking/Writing: dạng câu, tiêu chí cần ngần này câu đã có điểm mới đủ căn cứ */
export const MIN_OPEN_SCORED = 3;
/** Dạng câu, tiêu chí yếu khi dưới mức này (% điểm tối đa; tiêu chí 3/5 = 60%) */
export const OPEN_WEAK_PERCENT = 60;
export const OPEN_STRONG_PERCENT = 80;
/** Điểm tối đa của một tiêu chí */
export const CRITERION_MAX = 5;

/** Mức độ nặng khi hụt so với ngưỡng yếu hơn ngần này điểm % (trắc nghiệm: đúng dưới 50%) */
export const SEVERE_GAP = 30;

/** Kỹ năng trắc nghiệm có hổng nền khi đủ ngần này lượt câu Dễ mà đúng dưới WEAK_ACCURACY */
export const MIN_EASY_QUESTIONS = 5;

/** Mỗi kỳ cần đủ mẫu mới so xu hướng: kỹ năng trắc nghiệm theo lượt câu */
export const MIN_TREND_CHOICE_SKILL = 10;
/** Chênh lệch giữa hai kỳ (điểm %) từ mức này trở lên là tiến bộ hoặc giảm */
export const TREND_DELTA = 5;

/** Kỹ năng trắc nghiệm đủ dữ liệu khi có ngần này lượt câu; cả bộ số liệu cũng dùng mức này */
export const ENOUGH_CHOICE_QUESTIONS = 20;

/**
 * Bỏ trống nhiều: kỹ năng có từ HIGH_SKIP_PERCENT % câu bỏ trống trở lên. Tách "không làm" (hết giờ,
 * bỏ dở) khỏi "làm sai" vì lời khuyên khác nhau; tỉ lệ đúng vẫn tính câu bỏ trống là sai như lúc chấm
 */
export const HIGH_SKIP_PERCENT = 30;
/** Trắc nghiệm cần ngần này lượt câu mới xét bỏ trống nhiều; Speaking/Writing dùng MIN_OPEN_SCORED */
export const MIN_SKIP_CHOICE_QUESTIONS = 10;

/** Số mục tối đa của danh sách điểm yếu ưu tiên và danh sách điểm mạnh */
export const PRIORITY_LIMIT = 5;

const DAY = 24 * 60 * 60 * 1000;

export const SKILL_ORDER: readonly Skill[] = [
  Skill.LISTENING,
  Skill.READING,
  Skill.SPEAKING,
  Skill.WRITING,
];
const CHOICE_SKILLS: readonly Skill[] = [Skill.LISTENING, Skill.READING];
const DIFFICULTY_ORDER: readonly Difficulty[] = [
  Difficulty.EASY,
  Difficulty.MEDIUM,
  Difficulty.HARD,
];

// ---------------------------------------------------------------
// Kiểu dữ liệu
// ---------------------------------------------------------------

export interface AbilityWindow {
  from: Date;
  recentFrom: Date;
  to: Date;
}

/** Khoảng 90 ngày tính lùi từ bây giờ và ranh giới kỳ gần đây (30 ngày) */
export function abilityWindow(now: Date): AbilityWindow {
  return {
    from: new Date(now.getTime() - ABILITY_WINDOW_DAYS * DAY),
    recentFrom: new Date(now.getTime() - RECENT_DAYS * DAY),
    to: now,
  };
}

/** Lượt câu trắc nghiệm gom theo kỹ năng, Part, chủ đề, độ khó, kỳ */
export interface ChoiceRow extends ScopeRow {
  difficulty: Difficulty;
  /** Thuộc kỳ gần đây (30 ngày) */
  recent: boolean;
}

export type OpenAnswerStatus = 'SCORED' | 'BLANK' | 'PENDING';

/** Một lượt câu Speaking/Writing */
export interface OpenAnswerRow {
  skill: Skill;
  part: number;
  recent: boolean;
  /** SCORED: đã có điểm · BLANK: bỏ trống (0 điểm) · PENDING: chờ chấm hoặc chấm lỗi */
  status: OpenAnswerStatus;
  /** Điểm hiệu lực (giáo viên ưu tiên hơn AI); BLANK là 0, PENDING là null */
  score: number | null;
  /** Điểm tiêu chí 0–5 đã gộp (giáo viên ưu tiên, thiếu thì lấy của AI); null khi không có */
  criteria: Record<string, number> | null;
}

export type DataStatus = 'ENOUGH' | 'LOW' | 'NONE';
export type TrendDirection = 'IMPROVING' | 'DECLINING' | 'STABLE' | 'INSUFFICIENT_DATA';
export type Assessment = 'WEAK' | 'STRONG' | 'OK' | 'INSUFFICIENT_DATA';
export type Severity = 'SEVERE' | 'MODERATE';
export type AbilityItemKind = 'TOPIC' | 'OPEN_PART' | 'CRITERION';

export interface Trend {
  direction: TrendDirection;
  recent: number | null;
  previous: number | null;
  /** recent − previous (điểm %); null khi một kỳ thiếu mẫu */
  delta: number | null;
}

/** Đánh giá một mục (chủ đề, dạng câu, tiêu chí) theo ngưỡng */
export interface Judgement {
  assessment: Assessment;
  severity: Severity | null;
}

// ---------------------------------------------------------------
// Quy tắc
// ---------------------------------------------------------------

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Xu hướng: so tỉ lệ kỳ gần đây với kỳ trước, mỗi kỳ phải đủ mẫu */
export function trendOf(
  recent: { rate: number | null; samples: number },
  previous: { rate: number | null; samples: number },
  minSamples: number,
): Trend {
  const recentRate = recent.samples >= minSamples ? recent.rate : null;
  const previousRate = previous.samples >= minSamples ? previous.rate : null;
  if (recentRate === null || previousRate === null) {
    return {
      direction: 'INSUFFICIENT_DATA',
      recent: recentRate,
      previous: previousRate,
      delta: null,
    };
  }
  const delta = round1(recentRate - previousRate);
  const direction: TrendDirection =
    delta >= TREND_DELTA ? 'IMPROVING' : delta <= -TREND_DELTA ? 'DECLINING' : 'STABLE';
  return { direction, recent: recentRate, previous: previousRate, delta };
}

/**
 * Yếu khi đủ mẫu và dưới ngưỡng yếu (nặng khi hụt hơn SEVERE_GAP điểm %: trắc nghiệm dưới 50%, Speaking/Writing dưới 30%), mạnh khi đạt ngưỡng mạnh;
 * thiếu mẫu thì chưa kết luận
 */
export function judge(
  rate: number | null,
  samples: number,
  rule: { minSamples: number; weakBelow: number; strongFrom: number },
): Judgement {
  if (rate === null || samples < rule.minSamples) {
    return { assessment: 'INSUFFICIENT_DATA', severity: null };
  }
  if (rate < rule.weakBelow) {
    return {
      assessment: 'WEAK',
      severity: rule.weakBelow - rate > SEVERE_GAP ? 'SEVERE' : 'MODERATE',
    };
  }
  return { assessment: rate >= rule.strongFrom ? 'STRONG' : 'OK', severity: null };
}

export const TOPIC_RULE = {
  minSamples: MIN_TOPIC_QUESTIONS,
  weakBelow: WEAK_ACCURACY,
  strongFrom: STRONG_ACCURACY,
};
export const OPEN_RULE = {
  minSamples: MIN_OPEN_SCORED,
  weakBelow: OPEN_WEAK_PERCENT,
  strongFrom: OPEN_STRONG_PERCENT,
};

function groupBy<T, K>(rows: readonly T[], key: (row: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = groups.get(k);
    if (list) list.push(row);
    else groups.set(k, [row]);
  }
  return groups;
}

const recentOf = <T extends { recent: boolean }>(rows: readonly T[]) =>
  rows.filter((r) => r.recent);
const previousOf = <T extends { recent: boolean }>(rows: readonly T[]) =>
  rows.filter((r) => !r.recent);

/** % đúng và số lượt câu của một nhóm trắc nghiệm */
function choiceRate(rows: readonly ChoiceRow[]): { rate: number | null; samples: number } {
  const stat = totalStat([...rows]);
  return { rate: stat.accuracy, samples: stat.total };
}

/** Xu hướng của một nhóm trắc nghiệm */
export function choiceTrend(rows: readonly ChoiceRow[], minSamples: number): Trend {
  return trendOf(choiceRate(recentOf(rows)), choiceRate(previousOf(rows)), minSamples);
}

/** Gom lượt câu Speaking/Writing về dạng của trang Tiến độ để dùng lại cách tính % điểm */
export function toOpenScopeRows(rows: readonly OpenAnswerRow[]): OpenScopeRow[] {
  return [...groupBy(rows, (row) => `${row.skill}-${row.part}`)].map(([, items]) => ({
    skill: items[0].skill,
    part: items[0].part,
    total: items.length,
    pending: items.filter((row) => row.status === 'PENDING').length,
    earned: items.reduce((acc, row) => acc + (row.status === 'PENDING' ? 0 : (row.score ?? 0)), 0),
  }));
}

/** % điểm và số câu đã có điểm của một nhóm Speaking/Writing (câu chờ chấm chưa tính) */
export function openRate(rows: readonly OpenAnswerRow[]): { rate: number | null; samples: number } {
  const scored = rows.filter((row) => row.status !== 'PENDING');
  // Mỗi Part một thang điểm riêng (Writing P1 0–3, P3 0–5…) nên cộng điểm tối đa theo từng câu
  const max = scored.reduce((acc, row) => acc + openMaxScore(row.skill, row.part), 0);
  const earned = scored.reduce((acc, row) => acc + (row.score ?? 0), 0);
  return { rate: percentOf(earned, max), samples: scored.length };
}

export function openTrend(rows: readonly OpenAnswerRow[]): Trend {
  return trendOf(openRate(recentOf(rows)), openRate(previousOf(rows)), MIN_OPEN_SCORED);
}

/** Tiêu chí của từng kỹ năng, theo thứ tự hiển thị */
export const CRITERIA_OF: Partial<Record<Skill, readonly { key: string; label: string }[]>> = {
  [Skill.SPEAKING]: SPEAKING_CRITERIA,
  [Skill.WRITING]: WRITING_CRITERIA,
};

/**
 * Gộp điểm tiêu chí: giáo viên chấm có tiêu chí nào thì lấy tiêu chí đó, thiếu thì lấy của AI. Chỉ
 * giữ khóa của kỹ năng và giá trị hợp lệ 0–5 (bỏ subScores của Speaking Part 1)
 */
export function mergeCriteria(
  skill: Skill,
  effective: unknown,
  ai: unknown,
): Record<string, number> | null {
  const keys = CRITERIA_OF[skill]?.map((item) => item.key) ?? [];
  const pick = (source: unknown, key: string): number | undefined => {
    if (!source || typeof source !== 'object') return undefined;
    const value = (source as Record<string, unknown>)[key];
    return typeof value === 'number' && value >= 0 && value <= CRITERION_MAX ? value : undefined;
  };
  const merged: Record<string, number> = {};
  for (const key of keys) {
    const value = pick(effective, key) ?? pick(ai, key);
    if (value !== undefined) merged[key] = value;
  }
  return Object.keys(merged).length > 0 ? merged : null;
}

/** Điểm một tiêu chí của các câu đã chấm: trung bình (0–5), % và số câu */
export function criterionRate(
  rows: readonly OpenAnswerRow[],
  key: string,
): { average: number | null; rate: number | null; samples: number } {
  const values = rows
    .filter((row) => row.status === 'SCORED')
    .map((row) => row.criteria?.[key])
    .filter((value): value is number => value !== undefined);
  if (values.length === 0) return { average: null, rate: null, samples: 0 };
  const total = values.reduce((acc, value) => acc + value, 0);
  return {
    average: Math.round((total / values.length) * 100) / 100,
    rate: percentOf(total, values.length * CRITERION_MAX),
    samples: values.length,
  };
}

/** Trạng thái dữ liệu của một kỹ năng; kỹ năng chưa làm không bị coi là yếu */
export function dataStatusOf(skill: Skill, samples: number, total: number): DataStatus {
  if (total === 0) return 'NONE';
  const enough = CHOICE_SKILLS.includes(skill) ? ENOUGH_CHOICE_QUESTIONS : MIN_OPEN_SCORED;
  return samples >= enough ? 'ENOUGH' : 'LOW';
}

/** Số câu bỏ trống, tỉ lệ bỏ trống và cờ bỏ trống nhiều (đủ mẫu, từ HIGH_SKIP_PERCENT %) */
export function skipStat(
  skipped: number,
  samples: number,
  minSamples: number,
): { skipped: number; skipRate: number | null; highSkip: boolean } {
  const skipRate = percentOf(skipped, samples);
  return {
    skipped,
    skipRate,
    highSkip: samples >= minSamples && skipRate !== null && skipRate >= HIGH_SKIP_PERCENT,
  };
}

/** Cả bộ số liệu đủ để phân tích: đủ lượt câu trắc nghiệm hoặc đủ câu Speaking/Writing đã có điểm */
export function hasEnoughData(choiceTotal: number, openScored: number): boolean {
  return choiceTotal >= ENOUGH_CHOICE_QUESTIONS || openScored >= MIN_OPEN_SCORED;
}

/** Tỉ lệ đúng theo độ khó của từng kỹ năng trắc nghiệm (L trước R, Dễ → Khó) */
export function difficultyStats(rows: readonly ChoiceRow[]) {
  return [...groupBy(rows, (row) => `${row.skill}-${row.difficulty}`)]
    .map(([, items]) => ({
      skill: items[0].skill,
      difficulty: items[0].difficulty,
      ...totalStat(items),
    }))
    .sort(
      (a, b) =>
        SKILL_ORDER.indexOf(a.skill) - SKILL_ORDER.indexOf(b.skill) ||
        DIFFICULTY_ORDER.indexOf(a.difficulty) - DIFFICULTY_ORDER.indexOf(b.difficulty),
    );
}

/** Kỹ năng có hổng nền: đủ lượt câu Dễ mà đúng dưới ngưỡng yếu */
export function foundationGaps(rows: readonly ChoiceRow[]) {
  return difficultyStats(rows).filter(
    (stat) =>
      stat.difficulty === Difficulty.EASY &&
      stat.total >= MIN_EASY_QUESTIONS &&
      stat.accuracy !== null &&
      stat.accuracy < WEAK_ACCURACY,
  );
}

/** Thống kê một chủ đề kèm đánh giá và xu hướng */
export function topicAbilities(rows: readonly ChoiceRow[], topics: ReadonlyMap<string, TopicInfo>) {
  return [...groupBy(rows, (row) => row.topicId)]
    .flatMap(([topicId, items]) => {
      const topic = topics.get(topicId);
      if (!topic) return [];
      const stat = totalStat(items);
      return [
        {
          topicId,
          name: topic.name,
          skill: topic.skill,
          parts: topic.parts,
          ...stat,
          ...judge(stat.accuracy, stat.total, TOPIC_RULE),
          trend: choiceTrend(items, MIN_TOPIC_QUESTIONS),
        },
      ];
    })
    .sort(
      (a, b) =>
        (a.accuracy ?? 0) - (b.accuracy ?? 0) ||
        b.total - a.total ||
        a.name.localeCompare(b.name, 'vi'),
    );
}

// ---------------------------------------------------------------
// Danh sách điểm yếu ưu tiên, điểm mạnh
// ---------------------------------------------------------------

/** Một điểm yếu hoặc điểm mạnh trong danh sách chung */
export interface AbilityItem {
  kind: AbilityItemKind;
  skill: Skill;
  /** TOPIC, OPEN_PART: Part; CRITERION: null */
  part: number | null;
  /** TOPIC: các Part dùng chủ đề */
  parts: number[];
  topicId: string | null;
  /** CRITERION: khóa tiêu chí */
  criterion: string | null;
  name: string;
  /** % đúng (trắc nghiệm) hoặc % điểm (Speaking/Writing) */
  rate: number;
  /** Ngưỡng yếu của loại mục (%) */
  threshold: number;
  /** threshold − rate, dương là hụt */
  gap: number;
  /** Số lượt câu (trắc nghiệm) hoặc số câu đã có điểm */
  samples: number;
  severity: Severity | null;
  trend: Trend;
}

/**
 * Điểm yếu: hụt nhiều nhất trước; bằng nhau thì mục nhiều câu hơn trước (càng chắc là yếu thật),
 * rồi mục có xu hướng giảm trước
 */
export function rankWeaknesses(items: readonly AbilityItem[]): AbilityItem[] {
  const declining = (item: AbilityItem) => (item.trend.direction === 'DECLINING' ? 0 : 1);
  return [...items]
    .sort((a, b) => b.gap - a.gap || b.samples - a.samples || declining(a) - declining(b))
    .slice(0, PRIORITY_LIMIT);
}

/** Điểm mạnh: tối đa STRONG_TOPIC_LIMIT chủ đề, tổng tối đa PRIORITY_LIMIT mục, cao nhất trước */
export function rankStrengths(items: readonly AbilityItem[]): AbilityItem[] {
  const sorted = [...items].sort((a, b) => b.rate - a.rate || b.samples - a.samples);
  let topics = 0;
  return sorted
    .filter((item) => item.kind !== 'TOPIC' || ++topics <= STRONG_TOPIC_LIMIT)
    .slice(0, PRIORITY_LIMIT);
}

/** Đưa mục đã đánh giá vào danh sách chung; rate phải khác null (mục đã đủ mẫu) */
export function toItem(
  base: Omit<AbilityItem, 'gap' | 'rate' | 'severity' | 'threshold'>,
  rate: number,
  threshold: number,
  severity: Severity | null,
): AbilityItem {
  return { ...base, rate, threshold, gap: round1(threshold - rate), severity };
}

// ---------------------------------------------------------------
// Ghép toàn bộ số liệu năng lực
// ---------------------------------------------------------------

const isPending = (row: OpenAnswerRow) => row.status === 'PENDING';
const isBlank = (row: OpenAnswerRow) => row.status === 'BLANK';

function skillAbility(skill: Skill, choice: readonly ChoiceRow[], open: readonly OpenAnswerRow[]) {
  if (CHOICE_SKILLS.includes(skill)) {
    const rows = choice.filter((row) => row.skill === skill);
    const stat = totalStat(rows);
    return {
      skill,
      dataStatus: dataStatusOf(skill, stat.total, stat.total),
      samples: stat.total,
      rate: stat.accuracy,
      pending: 0,
      ...skipStat(stat.skipped, stat.total, MIN_SKIP_CHOICE_QUESTIONS),
      trend: choiceTrend(rows, MIN_TREND_CHOICE_SKILL),
    };
  }
  const rows = open.filter((row) => row.skill === skill);
  const { rate, samples } = openRate(rows);
  return {
    skill,
    dataStatus: dataStatusOf(skill, samples, rows.length),
    samples,
    rate,
    pending: rows.filter(isPending).length,
    // Câu chờ chấm chưa tính: tỉ lệ bỏ trống trên các câu đã có điểm (bỏ trống là 0 điểm)
    ...skipStat(rows.filter(isBlank).length, samples, MIN_OPEN_SCORED),
    trend: openTrend(rows),
  };
}

function criterionAbilities(open: readonly OpenAnswerRow[]) {
  return SKILL_ORDER.flatMap((skill) => {
    const rows = open.filter((row) => row.skill === skill);
    return (CRITERIA_OF[skill] ?? []).flatMap(({ key, label }) => {
      const stat = criterionRate(rows, key);
      if (stat.samples === 0) return [];
      return [
        {
          skill,
          key,
          label,
          ...stat,
          ...judge(stat.rate, stat.samples, OPEN_RULE),
          trend: trendOf(
            criterionRate(recentOf(rows), key),
            criterionRate(previousOf(rows), key),
            MIN_OPEN_SCORED,
          ),
        },
      ];
    });
  });
}

/** Ghép số liệu năng lực từ các lượt câu trong khoảng 90 ngày (hàm thuần, không đụng DB) */
export function buildAbilityStats(
  window: AbilityWindow,
  choice: readonly ChoiceRow[],
  open: readonly OpenAnswerRow[],
  topicMap: ReadonlyMap<string, TopicInfo>,
): AbilityStats {
  const topics = topicAbilities(choice, topicMap);
  const openParts = openPartStats(toOpenScopeRows(open)).map((part) => {
    const rows = open.filter((row) => row.skill === part.skill && row.part === part.part);
    return {
      ...part,
      blank: rows.filter(isBlank).length,
      ...judge(part.percent, part.scored, OPEN_RULE),
      trend: openTrend(rows),
    };
  });
  const criteria = criterionAbilities(open);

  // Mọi mục đã đánh giá (đủ mẫu) đưa về một dạng chung để xếp điểm yếu, điểm mạnh
  const items = [
    ...topics.map((topic) => ({
      judged: topic,
      rate: topic.accuracy,
      threshold: WEAK_ACCURACY,
      base: {
        kind: 'TOPIC' as const,
        skill: topic.skill,
        part: null,
        parts: topic.parts,
        topicId: topic.topicId,
        criterion: null,
        name: topic.name,
        samples: topic.total,
        trend: topic.trend,
      },
    })),
    ...openParts.map((part) => ({
      judged: part,
      rate: part.percent,
      threshold: OPEN_WEAK_PERCENT,
      base: {
        kind: 'OPEN_PART' as const,
        skill: part.skill,
        part: part.part,
        parts: [part.part],
        topicId: null,
        criterion: null,
        name: part.name,
        samples: part.scored,
        trend: part.trend,
      },
    })),
    ...criteria.map((criterion) => ({
      judged: criterion,
      rate: criterion.rate,
      threshold: OPEN_WEAK_PERCENT,
      base: {
        kind: 'CRITERION' as const,
        skill: criterion.skill,
        part: null,
        parts: [],
        topicId: null,
        criterion: criterion.key,
        name: criterion.label,
        samples: criterion.samples,
        trend: criterion.trend,
      },
    })),
  ];
  const collect = (assessment: Assessment) =>
    items.flatMap(({ judged, rate, threshold, base }) =>
      judged.assessment === assessment && rate !== null
        ? [toItem(base, rate, threshold, judged.severity)]
        : [],
    );

  const choiceTotal = totalStat([...choice]).total;
  const openScored = open.filter((row) => !isPending(row)).length;

  return {
    window,
    enoughData: hasEnoughData(choiceTotal, openScored),
    skills: SKILL_ORDER.map((skill) => skillAbility(skill, choice, open)),
    parts: partStats([...choice]),
    difficulties: difficultyStats(choice),
    foundationGaps: foundationGaps(choice),
    topics,
    openParts,
    criteria,
    weaknesses: rankWeaknesses(collect('WEAK')),
    strengths: rankStrengths(collect('STRONG')),
    thresholds: {
      windowDays: ABILITY_WINDOW_DAYS,
      recentDays: RECENT_DAYS,
      minTopicQuestions: MIN_TOPIC_QUESTIONS,
      weakAccuracy: WEAK_ACCURACY,
      strongAccuracy: STRONG_ACCURACY,
      minOpenScored: MIN_OPEN_SCORED,
      openWeakPercent: OPEN_WEAK_PERCENT,
      openStrongPercent: OPEN_STRONG_PERCENT,
      severeGap: SEVERE_GAP,
      trendDelta: TREND_DELTA,
      enoughChoiceQuestions: ENOUGH_CHOICE_QUESTIONS,
      highSkipPercent: HIGH_SKIP_PERCENT,
      minSkipChoiceQuestions: MIN_SKIP_CHOICE_QUESTIONS,
    },
  };
}

import type { Difficulty, Skill } from '../../generated/prisma/enums.js';
import { partOrder } from '../exams/exam-structure.js';

/**
 * EASIER: chủ đề yếu nặng hoặc kỹ năng hổng kiến thức nền, ưu tiên câu Dễ, Trung bình ·
 * HARDER: chủ đề yếu vừa, ưu tiên Trung bình, Khó · MIXED: chủ đề tự chọn, không ưu tiên độ khó
 */
export type DifficultyMode = 'EASIER' | 'HARDER' | 'MIXED';

const DIFFICULTY_RANK: Record<DifficultyMode, Record<Difficulty, number>> = {
  EASIER: { EASY: 0, MEDIUM: 0, HARD: 1 },
  HARDER: { EASY: 1, MEDIUM: 0, HARD: 0 },
  MIXED: { EASY: 0, MEDIUM: 0, HARD: 0 },
};

/** Một đơn vị chọn: một câu đơn, hoặc cả nhóm câu (lấy nguyên nhóm kèm đoạn văn, âm thanh) */
export interface PracticeUnit {
  /** id câu đơn hoặc id nhóm */
  key: string;
  skill: Skill;
  part: number;
  difficulty: Difficulty;
  /** Câu của đơn vị, theo thứ tự trong nhóm */
  questionIds: string[];
  /** Các chủ đề đơn vị này thuộc về (chủ đề của câu, chủ đề của nhóm) */
  topicIds: string[];
}

/** Lần làm gần nhất của một câu trong các bài đã nộp */
export interface QuestionHistory {
  /** false: làm sai hoặc bỏ trống */
  correct: boolean;
  answeredAt: Date;
}

export interface PracticeTopicPlan {
  topicId: string;
  mode: DifficultyMode;
}

export interface SelectInput {
  /** Chủ đề theo thứ tự học viên chọn */
  topics: readonly PracticeTopicPlan[];
  units: readonly PracticeUnit[];
  history: ReadonlyMap<string, QuestionHistory>;
  count: number;
  /** Thứ tự ngẫu nhiên giữa các đơn vị ngang nhau (test truyền hàm cố định) */
  tiebreak?: (unit: PracticeUnit) => number;
}

/** 0: chưa làm · 1: làm sai hoặc bỏ trống · 2: làm đúng */
function tierOf(questionId: string, history: ReadonlyMap<string, QuestionHistory>): number {
  const item = history.get(questionId);
  if (!item) return 0;
  return item.correct ? 2 : 1;
}

/** Mức ưu tiên theo lịch sử: trung bình của các câu (nhóm có cả câu chưa làm và câu đã làm) */
export function historyRank(
  unit: Pick<PracticeUnit, 'questionIds'>,
  history: ReadonlyMap<string, QuestionHistory>,
): { tier: number; lastAt: number } {
  const tiers = unit.questionIds.map((id) => tierOf(id, history));
  const tier = tiers.reduce((sum, value) => sum + value, 0) / Math.max(1, tiers.length);
  // Câu làm lâu nhất trước: lấy lần làm gần nhất của đơn vị; chưa làm lần nào thì đứng đầu
  const times = unit.questionIds
    .map((id) => history.get(id)?.answeredAt.getTime())
    .filter((time): time is number => time !== undefined);
  return { tier, lastAt: times.length > 0 ? Math.max(...times) : 0 };
}

/**
 * Xếp hạng đơn vị của một chủ đề: chưa làm trước, rồi làm sai/bỏ trống, rồi làm đúng (làm lâu nhất
 * trước); cùng mức thì theo độ khó ưu tiên, rồi ngẫu nhiên
 */
export function rankUnits(
  units: readonly PracticeUnit[],
  history: ReadonlyMap<string, QuestionHistory>,
  mode: DifficultyMode,
  tiebreak: (unit: PracticeUnit) => number,
): PracticeUnit[] {
  const keyed = units.map((unit) => ({
    unit,
    ...historyRank(unit, history),
    difficulty: DIFFICULTY_RANK[mode][unit.difficulty],
    random: tiebreak(unit),
  }));
  return keyed
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        a.difficulty - b.difficulty ||
        a.lastAt - b.lastAt ||
        a.random - b.random,
    )
    .map((item) => item.unit);
}

/** Chia đều số câu cho các chủ đề, phần dư cho chủ đề chọn trước */
export function splitCount(count: number, topics: number): number[] {
  if (topics <= 0) return [];
  const base = Math.floor(count / topics);
  return Array.from({ length: topics }, (_, index) => base + (index < count % topics ? 1 : 0));
}

/**
 * Chọn câu cho bộ luyện tập. Lượt 1: mỗi chủ đề lấy tới phần của mình; nhóm không vừa phần còn lại
 * thì bỏ qua. Lượt 2: chủ đề thiếu câu thì phần thiếu chuyển sang các chủ đề còn câu. Tổng không bao
 * giờ vượt count. Kết quả sắp theo Part như đề thật, câu của nhóm liền nhau
 */
export function selectPractice({
  topics,
  units,
  history,
  count,
  tiebreak = () => Math.random(),
}: SelectInput): PracticeUnit[] {
  const randoms = new Map(units.map((unit) => [unit.key, tiebreak(unit)]));
  const ranked = topics.map((topic) =>
    rankUnits(
      units.filter((unit) => unit.topicIds.includes(topic.topicId)),
      history,
      topic.mode,
      (unit) => randoms.get(unit.key) ?? 0,
    ),
  );

  const used = new Set<string>();
  const picked: PracticeUnit[] = [];
  let total = 0;
  const take = (unit: PracticeUnit) => {
    used.add(unit.key);
    picked.push(unit);
    total += unit.questionIds.length;
  };

  splitCount(count, topics.length).forEach((quota, index) => {
    let taken = 0;
    for (const unit of ranked[index]) {
      if (taken >= quota) break;
      if (used.has(unit.key) || taken + unit.questionIds.length > quota) continue;
      take(unit);
      taken += unit.questionIds.length;
    }
  });

  for (const list of ranked) {
    for (const unit of list) {
      if (total >= count) break;
      if (used.has(unit.key) || total + unit.questionIds.length > count) continue;
      take(unit);
    }
  }

  const order = new Map(picked.map((unit, index) => [unit.key, index]));
  return picked.sort(
    (a, b) =>
      partOrder(a.skill, a.part) - partOrder(b.skill, b.part) ||
      (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0),
  );
}

/** Tổng số câu của các đơn vị */
export function questionTotal(units: readonly Pick<PracticeUnit, 'questionIds'>[]): number {
  return units.reduce((sum, unit) => sum + unit.questionIds.length, 0);
}

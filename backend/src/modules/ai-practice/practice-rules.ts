import type { Prisma } from '../../generated/prisma/client.js';
import { AttemptStatus, ExamKind, Skill } from '../../generated/prisma/enums.js';
import { WEAK_ACCURACY } from '../progress/ability-stats.js';
import type { AbilityTopic } from '../progress/ability-stats.types.js';
import type { DifficultyMode } from './practice-selection.js';

// Quy tắc thuần của bộ luyện tập AI (SPRINT-61), không đụng DB để test được riêng

/** Số câu học viên được chọn cho một bộ */
export const PRACTICE_QUESTION_COUNTS = [10, 20, 30] as const;
export type PracticeQuestionCount = (typeof PRACTICE_QUESTION_COUNTS)[number];
/** Số chủ đề tối đa trong một bộ */
export const MAX_PRACTICE_TOPICS = 3;
/** Chọn được ít hơn số câu này thì không tạo bộ */
export const MIN_PRACTICE_QUESTIONS = 5;
/** Số bộ mới mỗi ngày (giờ Việt Nam); làm lại bộ cũ không tính */
export const PRACTICE_DAILY_LIMIT = 10;
/** Số chủ đề gợi ý tối đa */
export const SUGGESTION_LIMIT = 5;
/** Kỹ năng có câu trắc nghiệm: chỉ hai kỹ năng này tạo được bộ luyện tập */
export const PRACTICE_SKILLS: readonly Skill[] = [Skill.LISTENING, Skill.READING];

const DAY_MS = 24 * 60 * 60 * 1000;
/** Việt Nam không đổi giờ theo mùa: luôn UTC+7 */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** 0h hôm nay theo giờ Việt Nam và lúc sang ngày mới */
export function vietnamDay(now: Date): { from: Date; resetAt: Date } {
  const start = Math.floor((now.getTime() + VN_OFFSET_MS) / DAY_MS) * DAY_MS - VN_OFFSET_MS;
  return { from: new Date(start), resetAt: new Date(start + DAY_MS) };
}

const SUBMITTED: AttemptStatus[] = [AttemptStatus.SUBMITTED, AttemptStatus.GRADED];

/**
 * Bộ "làm dở" của học viên: đang có lượt làm chưa nộp, hoặc chưa nộp lần nào (lượt đầu đã bị hủy).
 * Mỗi học viên chỉ có một bộ như vậy. exceptExamId: bỏ qua bộ đang xét (làm lại chính bộ đó)
 */
export function unfinishedPracticeWhere(
  studentId: string,
  exceptExamId?: string,
): Prisma.ExamWhereInput {
  return {
    kind: ExamKind.AI_PRACTICE,
    ownerStudentId: studentId,
    deletedAt: null,
    ...(exceptExamId ? { id: { not: exceptExamId } } : {}),
    OR: [
      { attempts: { some: { status: AttemptStatus.IN_PROGRESS } } },
      { attempts: { none: { status: { in: SUBMITTED } } } },
    ],
  };
}

/** "P5/P6 – Từ loại" → "Từ loại": tên chủ đề đã có tiền tố Part, tên bộ ghi Part riêng */
export function topicLabel(name: string): string {
  return name.replace(/^P\d+(?:\s*\/\s*P\d+)*\s*[–-]\s*/u, '').trim() || name;
}

/**
 * Tên bộ: "Luyện tập: Part 5 – Từ loại, Part 7 – Chi tiết". parts là các Part có câu trong bộ của
 * từng chủ đề (theo thứ tự học viên chọn)
 */
export function practiceTitle(
  topics: readonly { name: string; parts: readonly number[] }[],
): string {
  const items = topics.map(({ name, parts }) => {
    const sorted = [...new Set(parts)].sort((a, b) => a - b);
    const label = topicLabel(name);
    return sorted.length > 0 ? `Part ${sorted.join('/')} – ${label}` : label;
  });
  const title = `Luyện tập: ${items.join(', ')}`;
  return title.length > 255 ? `${title.slice(0, 254)}…` : title;
}

/** Độ khó ưu tiên của chủ đề theo mức yếu (chủ đề không có trong số liệu: trộn đều) */
export function difficultyModeOf(
  topic: Pick<AbilityTopic, 'skill' | 'assessment' | 'severity'> | undefined,
  foundationGapSkills: ReadonlySet<Skill>,
): DifficultyMode {
  if (!topic) return 'MIXED';
  if (topic.severity === 'SEVERE' || foundationGapSkills.has(topic.skill)) return 'EASIER';
  if (topic.assessment === 'WEAK') return 'HARDER';
  return 'MIXED';
}

/** WEAK: chủ đề đang yếu · INSUFFICIENT_DATA: đã làm nhưng chưa đủ câu để kết luận */
export type SuggestionReason = 'WEAK' | 'INSUFFICIENT_DATA';

export interface TopicSuggestion {
  topic: AbilityTopic;
  reason: SuggestionReason;
}

/**
 * Chủ đề nên luyện, theo thứ tự ưu tiên (cũng là lộ trình đơn giản): chủ đề Listening/Reading yếu,
 * hụt ngưỡng nhiều trước, rồi nhiều câu hơn, rồi đang giảm (giống điểm yếu của trang Phân tích).
 * Không có chủ đề yếu thì gợi ý chủ đề chưa đủ mẫu. Bỏ chủ đề không còn câu nào đang dùng
 */
export function suggestTopics(
  topics: readonly AbilityTopic[],
  hasQuestions: (topicId: string) => boolean,
): TopicSuggestion[] {
  const usable = topics.filter(
    (topic) => PRACTICE_SKILLS.includes(topic.skill) && hasQuestions(topic.topicId),
  );
  const declining = (topic: AbilityTopic) => (topic.trend.direction === 'DECLINING' ? 0 : 1);
  const gap = (topic: AbilityTopic) => WEAK_ACCURACY - (topic.accuracy ?? WEAK_ACCURACY);

  const weak = usable
    .filter((topic) => topic.assessment === 'WEAK')
    .sort((a, b) => gap(b) - gap(a) || b.total - a.total || declining(a) - declining(b));
  if (weak.length > 0) {
    return weak.slice(0, SUGGESTION_LIMIT).map((topic) => ({ topic, reason: 'WEAK' }));
  }
  return usable
    .filter((topic) => topic.assessment === 'INSUFFICIENT_DATA')
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0) || b.total - a.total)
    .slice(0, SUGGESTION_LIMIT)
    .map((topic) => ({ topic, reason: 'INSUFFICIENT_DATA' }));
}

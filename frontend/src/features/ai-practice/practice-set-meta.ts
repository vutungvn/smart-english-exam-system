import type {
  PracticeRecommendations,
  PracticeSetItem,
  PracticeSetStatus,
  PracticeSuggestionReason,
  PracticeTopicOption,
  Skill,
} from '@/api/generated';
import { newPracticeSetPath, PRACTICE_PATH } from '@/features/practice/practice-meta';
import { msg, type Msg } from '@/i18n';

// Bộ luyện tập AI (SPRINT-61): hàm thuần để test riêng

/** Số bộ hiện ở mục "Bộ luyện tập của tôi" trên trang Phân tích */
export const PRACTICE_SET_PREVIEW = 5;
export const PRACTICE_SETS_PAGE_SIZES = [10, 20, 50] as const;

const CHOICE_SKILLS: readonly Skill[] = ['LISTENING', 'READING'];

/**
 * Đích của nút "Luyện ngay": chủ đề Listening/Reading mở trang tạo bộ chọn sẵn chủ đề đó; dạng câu,
 * tiêu chí Speaking/Writing (hoặc không có quyền tạo bộ) mở danh sách đề lọc theo kỹ năng
 */
export function practiceNowPath(
  item: { skill: Skill; topicId: string | null },
  canCreateSet: boolean,
): string {
  if (canCreateSet && item.topicId && CHOICE_SKILLS.includes(item.skill)) {
    return newPracticeSetPath(item.topicId);
  }
  return `${PRACTICE_PATH}?skill=${item.skill}`;
}

export const STATUS_META: Record<PracticeSetStatus, { label: Msg; pill: string }> = {
  IN_PROGRESS: { label: msg('Đang làm'), pill: 'bg-warning-soft text-on-warning-soft' },
  NOT_SUBMITTED: { label: msg('Chưa nộp'), pill: 'bg-background text-foreground' },
  SUBMITTED: { label: msg('Đã nộp'), pill: 'bg-success-soft text-success' },
};

export const REASON_LABEL: Record<PracticeSuggestionReason, Msg> = {
  WEAK: msg('Đang yếu'),
  INSUFFICIENT_DATA: msg('Làm thêm để có số liệu'),
};

/** Chủ đề chọn sẵn: chủ đề trên đường dẫn (nếu chọn được), không có thì gợi ý đầu tiên */
export function initialTopics(
  rec: Pick<PracticeRecommendations, 'topics' | 'suggestions'>,
  topicParam: string | null,
): string[] {
  if (topicParam && rec.topics.some((topic) => topic.topicId === topicParam)) return [topicParam];
  const first = rec.suggestions[0];
  return first ? [first.topicId] : [];
}

/** Bật/tắt một chủ đề; đã đủ số chủ đề tối đa thì không thêm */
export function toggleTopic(selected: readonly string[], topicId: string, max: number): string[] {
  if (selected.includes(topicId)) return selected.filter((id) => id !== topicId);
  if (selected.length >= max) return [...selected];
  return [...selected, topicId];
}

/** Lý do chưa tạo được bộ mới: đang có bộ dở, hoặc đã tạo đủ số bộ trong ngày */
export type CreateBlock =
  | { kind: 'UNFINISHED'; set: PracticeSetItem }
  | { kind: 'LIMIT'; limit: number; resetAt: string }
  | null;

export function createBlock(
  rec: Pick<PracticeRecommendations, 'unfinished' | 'quota'>,
): CreateBlock {
  if (rec.unfinished) return { kind: 'UNFINISHED', set: rec.unfinished };
  if (rec.quota.remaining <= 0) {
    return { kind: 'LIMIT', limit: rec.quota.limit, resetAt: rec.quota.resetAt };
  }
  return null;
}

/** Lọc chủ đề theo từ khóa (không phân biệt hoa thường, dấu) */
export function filterTopics(topics: readonly PracticeTopicOption[], query: string) {
  const normalize = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  const needle = normalize(query.trim());
  if (!needle) return [...topics];
  return topics.filter((topic) => normalize(topic.name).includes(needle));
}

/** "82%" kết quả lần nộp gần nhất; null khi chưa nộp */
export function lastScore(item: Pick<PracticeSetItem, 'lastResult'>): string | null {
  const score = item.lastResult?.scaledScore;
  if (score === null || score === undefined) return null;
  return `${Number.isInteger(score) ? score : score.toFixed(1)}%`;
}

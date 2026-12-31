import type { KnowledgeNoteCategory, KnowledgeNoteStatus, Skill } from '@/api/generated';
import { adminPath } from '@/features/admin/admin-nav';
import { SKILL_META } from '@/features/question-bank/toeic';
import { msg, t, type Msg } from '@/i18n';

export const KNOWLEDGE_PATH = adminPath('knowledge');
export const NEW_NOTE_PATH = `${KNOWLEDGE_PATH}/new`;
export const notePath = (id: string) => `${KNOWLEDGE_PATH}/${id}`;

export const CATEGORY_LABELS: Record<KnowledgeNoteCategory, Msg> = {
  GRAMMAR: msg('Ngữ pháp'),
  VOCABULARY: msg('Từ vựng'),
  STRATEGY: msg('Chiến lược làm bài'),
};
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as KnowledgeNoteCategory[];

export const STATUS_META: Record<KnowledgeNoteStatus, { label: Msg; hint: Msg; pill: string }> = {
  READY: {
    label: msg('Sẵn sàng'),
    hint: msg('Chatbot tìm thấy được ghi chú này'),
    pill: 'bg-success-soft text-success',
  },
  PROCESSING: {
    label: msg('Đang xử lý'),
    hint: msg(
      'Thường xong trong khoảng 1 phút; hết lượt AI trong ngày thì chờ tới khi có lượt mới',
    ),
    pill: 'bg-accent text-brand',
  },
  FAILED: {
    label: msg('Lỗi'),
    hint: msg('Hệ thống tự thử lại sau 10 phút, hoặc bấm Thử lại'),
    pill: 'bg-danger-soft text-on-danger-soft',
  },
  DISABLED: {
    label: msg('Đã tắt'),
    hint: msg('Chatbot không dùng ghi chú này'),
    pill: 'bg-border/60 text-muted-foreground',
  },
};
export const STATUSES = Object.keys(STATUS_META) as KnowledgeNoteStatus[];

/** "Reading · Part 5", "Speaking", "Mọi kỹ năng" */
export function scopeLabel(skill: Skill | null, part: number | null): string {
  if (!skill) return t('Mọi kỹ năng');
  return part ? `${SKILL_META[skill].label} · Part ${part}` : SKILL_META[skill].label;
}

/** 0.786 → "79%" */
export const formatSimilarity = (value: number) => `${Math.round(value * 100)}%`;

/** Thông báo thành công mang theo khi lưu xong quay về danh sách */
export interface FlashState {
  flash?: string;
}

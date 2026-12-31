import { KnowledgeIndexStatus, type Skill } from '../../generated/prisma/enums.js';
import { TOEIC_PARTS } from '../questions/toeic-parts.js';

export const MAX_NOTE_TITLE = 200;
export const MAX_NOTE_CONTENT = 5000;

/** Trạng thái admin thấy: gộp công tắc bật/tắt và tiến độ tạo vector */
export const KNOWLEDGE_NOTE_STATUSES = ['PROCESSING', 'READY', 'FAILED', 'DISABLED'] as const;
export type KnowledgeNoteStatus = (typeof KNOWLEDGE_NOTE_STATUSES)[number];

const INDEX_STATUS = {
  PROCESSING: KnowledgeIndexStatus.PENDING,
  READY: KnowledgeIndexStatus.READY,
  FAILED: KnowledgeIndexStatus.FAILED,
} as const;

export function noteStatus(note: {
  isActive: boolean;
  indexStatus: KnowledgeIndexStatus;
}): KnowledgeNoteStatus {
  if (!note.isActive) return 'DISABLED';
  return note.indexStatus === KnowledgeIndexStatus.PENDING ? 'PROCESSING' : note.indexStatus;
}

/** Điều kiện lọc trong CSDL ứng với trạng thái */
export function statusFilter(status: KnowledgeNoteStatus): {
  isActive: boolean;
  indexStatus?: KnowledgeIndexStatus;
} {
  return status === 'DISABLED'
    ? { isActive: false }
    : { isActive: true, indexStatus: INDEX_STATUS[status] };
}

/** Cùng một bảng mã Unicode (chữ có dấu dựng sẵn) và bỏ khoảng trắng thừa: tránh hai tiêu đề nhìn y hệt */
export function normalizeTitle(title: string): string {
  return title.normalize('NFC').replace(/\s+/g, ' ').trim();
}

export function normalizeContent(content: string): string {
  return content.normalize('NFC').replace(/\r\n?/g, '\n').trim();
}

/** Lỗi của Part, null khi hợp lệ: Part phải thuộc kỹ năng đã chọn */
export function partError(skill: Skill | null, part: number | null): string | null {
  if (part === null) return null;
  if (!skill) return 'Chọn kỹ năng trước khi chọn Part';
  const parts = TOEIC_PARTS.filter((rule) => rule.skill === skill).map((rule) => rule.part);
  return parts.includes(part)
    ? null
    : `Part ${part} không thuộc ${skill}; dùng được: ${parts.join(', ')}`;
}

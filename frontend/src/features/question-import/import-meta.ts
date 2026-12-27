import type { ImportIssue } from '@/api/generated';
import { msg, t, type Msg } from '@/i18n';
import { currentLocale } from '@/i18n/format';

export const IMPORT_PATH = '/teacher/import';

/** Giới hạn của backend (backend/src/modules/question-import/import-format.ts), dùng để chặn sớm và hiển thị */
export const IMPORT_LIMITS = {
  zipBytes: 100 * 1024 * 1024,
  zipTotalMb: 300,
  questionRows: 2000,
  groupRows: 500,
  audioMb: 20,
  imageMb: 5,
} as const;

export type IssueSheet = ImportIssue['sheet'];

export const SHEET_META: Record<IssueSheet, { label: Msg; pill: string }> = {
  file: { label: msg('Tệp'), pill: 'bg-background text-foreground' },
  groups: { label: msg('groups'), pill: 'bg-skill-speaking-soft text-skill-speaking-ink' },
  questions: { label: msg('questions'), pill: 'bg-accent text-brand' },
  media: { label: msg('media/'), pill: 'bg-warning-soft text-on-warning-soft' },
};

export const SHEET_ORDER: readonly IssueSheet[] = ['file', 'groups', 'questions', 'media'];

/** 18,4 MB · 512 KB */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toLocaleString(currentLocale(), { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString(currentLocale())} KB`;
}

/** 15:42 */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' });
}

/** Kiểm tra sớm ở trình duyệt; backend vẫn kiểm tra lại nội dung tệp */
export function checkZipFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith('.zip')) return t('Chỉ nhận tệp .zip');
  if (file.size > IMPORT_LIMITS.zipBytes) return t('Tệp lớn hơn 100 MB, hãy chia thành nhiều tệp');
  if (file.size === 0) return t('Tệp rỗng');
  return null;
}

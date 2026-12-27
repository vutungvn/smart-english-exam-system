import { BookOpenCheck, Sparkles, Users, type LucideIcon } from 'lucide-react';
import type {
  ExamStatus,
  ExamUsageSort,
  ExportFormat,
  QuestionUsageSort,
  ScoringScale,
  Skill,
  StudentActivity,
  StudentActivitySort,
} from '@/api/generated';
import { formatNumber } from '@/features/admin/dashboard-meta';
import { findPartRule } from '@/features/question-bank/toeic';
import { msg, t, type Msg } from '@/i18n';

export const REPORT_TABS: { key: ReportTab; label: Msg; icon: LucideIcon }[] = [
  { key: 'students', label: msg('Hoạt động học viên'), icon: Users },
  { key: 'content', label: msg('Sử dụng nội dung'), icon: BookOpenCheck },
  { key: 'ai', label: msg('Nội dung AI'), icon: Sparkles },
];
export type ReportTab = 'students' | 'content' | 'ai';
export const REPORT_TAB_KEYS: readonly ReportTab[] = ['students', 'content', 'ai'];

export const FORMAT_NAMES: Record<ExportFormat, string> = { xlsx: 'Excel', csv: 'CSV' };

export const PAGE_SIZES = [10, 20, 50] as const;

const SKILL_SHORT: Record<Skill, string> = {
  LISTENING: 'L',
  READING: 'R',
  SPEAKING: 'S',
  WRITING: 'W',
};

/** "R5": nhãn ngắn trên trục biểu đồ */
export function partShort(skill: Skill, part: number): string {
  return `${SKILL_SHORT[skill]}${part}`;
}

/** "Reading Part 5 · Incomplete Sentences" */
export function partName(skill: Skill, part: number): string {
  const name = findPartRule(skill, part)?.name;
  const skillName = skill.charAt(0) + skill.slice(1).toLowerCase();
  return `${skillName} Part ${part}${name ? ` · ${name}` : ''}`;
}

/** Số hoặc "—" khi chưa có số liệu */
export function formatValue(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : formatNumber(value);
}

/** % làm tròn 1 chữ số, null → "—" */
export function formatPct(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `${formatNumber(value)}%`;
}

/** Độ lệch có dấu: "+3,1%" / "−2,5%" */
export function formatSignedPct(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(value))}%`;
}

/** 125 → "2 giờ 5 phút"; 45 → "45 phút" */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return t('{{minutes}} phút', { minutes: formatNumber(minutes) });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest
    ? t('{{hours}} giờ {{rest}} phút', { hours: formatNumber(hours), rest })
    : t('{{hours}} giờ', { hours: formatNumber(hours) });
}

export const SCALE_META: Record<ScoringScale, { label: Msg; short: Msg; pill: string }> = {
  TOEIC_990: {
    label: msg('TOEIC Listening & Reading'),
    short: msg('LR · 990'),
    pill: 'bg-accent text-brand',
  },
  TOEIC_SW: {
    label: msg('TOEIC Speaking & Writing'),
    short: msg('SW'),
    pill: 'bg-skill-speaking-soft text-skill-speaking-ink',
  },
  PERCENT: {
    label: msg('Thang %'),
    short: msg('Thang %'),
    pill: 'bg-background text-muted-foreground',
  },
};

export const EXAM_STATUS_META: Record<ExamStatus, { label: Msg; pill: string }> = {
  PUBLISHED: { label: msg('Đang xuất bản'), pill: 'bg-success-soft text-success' },
  UNPUBLISHED: { label: msg('Đã gỡ'), pill: 'bg-background text-muted-foreground' },
  DRAFT: { label: msg('Nháp'), pill: 'bg-warning-soft text-on-warning-soft' },
};

export const ACTIVITY_OPTIONS: { value: StudentActivity; label: Msg }[] = [
  { value: 'active', label: msg('Có nộp bài') },
  { value: 'inactive', label: msg('Chưa nộp bài') },
  { value: 'all', label: msg('Tất cả') },
];

export const STUDENT_SORT_OPTIONS: { value: StudentActivitySort; label: Msg }[] = [
  { value: 'attempts:desc', label: msg('Nộp nhiều bài nhất') },
  { value: 'attempts:asc', label: msg('Nộp ít bài nhất') },
  { value: 'lastAttemptAt:desc', label: msg('Nộp bài gần đây nhất') },
  { value: 'lrAverage:desc', label: msg('Điểm LR cao nhất') },
  { value: 'studyMinutes:desc', label: msg('Làm bài lâu nhất') },
  { value: 'fullName:asc', label: msg('Họ tên A → Z') },
];

export const EXAM_SORT_OPTIONS: { value: ExamUsageSort; label: Msg }[] = [
  { value: 'submitted:desc', label: msg('Nhiều lượt nộp nhất') },
  { value: 'started:desc', label: msg('Nhiều lượt bắt đầu nhất') },
  { value: 'completionRate:asc', label: msg('Tỉ lệ nộp thấp nhất') },
  { value: 'averageScore:desc', label: msg('Điểm TB cao nhất') },
  { value: 'publishedAt:desc', label: msg('Xuất bản gần đây') },
  { value: 'title:asc', label: msg('Tên đề A → Z') },
];

export const QUESTION_SORT_OPTIONS: { value: QuestionUsageSort; label: Msg }[] = [
  { value: 'answered:desc', label: msg('Nhiều lượt trả lời nhất') },
  { value: 'scorePercent:asc', label: msg('Nhiều học viên sai nhất') },
  { value: 'scorePercent:desc', label: msg('Tỉ lệ đúng cao nhất') },
  { value: 'code:asc', label: msg('Mã câu A → Z') },
];

/** Màu thanh tỉ lệ đúng: < 50% đỏ, < 70% vàng, còn lại xanh */
export function scoreTone(value: number | null): string {
  if (value === null) return 'bg-border';
  if (value < 50) return 'bg-destructive';
  if (value < 70) return 'bg-warning';
  return 'bg-skill-listening';
}

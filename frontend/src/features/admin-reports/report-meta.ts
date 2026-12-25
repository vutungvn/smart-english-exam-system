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

export const REPORT_TABS: { key: ReportTab; label: string; icon: LucideIcon }[] = [
  { key: 'students', label: 'Hoạt động học viên', icon: Users },
  { key: 'content', label: 'Sử dụng nội dung', icon: BookOpenCheck },
  { key: 'ai', label: 'Nội dung AI', icon: Sparkles },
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
  if (minutes < 60) return `${formatNumber(minutes)} phút`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${formatNumber(hours)} giờ ${rest} phút` : `${formatNumber(hours)} giờ`;
}

export const SCALE_META: Record<ScoringScale, { label: string; short: string; pill: string }> = {
  TOEIC_990: {
    label: 'TOEIC Listening & Reading',
    short: 'LR · 990',
    pill: 'bg-accent text-brand',
  },
  TOEIC_SW: {
    label: 'TOEIC Speaking & Writing',
    short: 'SW',
    pill: 'bg-skill-speaking-soft text-skill-speaking-ink',
  },
  PERCENT: { label: 'Thang %', short: 'Thang %', pill: 'bg-background text-muted-foreground' },
};

export const EXAM_STATUS_META: Record<ExamStatus, { label: string; pill: string }> = {
  PUBLISHED: { label: 'Đang xuất bản', pill: 'bg-success-soft text-success' },
  UNPUBLISHED: { label: 'Đã gỡ', pill: 'bg-background text-muted-foreground' },
  DRAFT: { label: 'Nháp', pill: 'bg-warning-soft text-on-warning-soft' },
};

export const ACTIVITY_OPTIONS: { value: StudentActivity; label: string }[] = [
  { value: 'active', label: 'Có nộp bài' },
  { value: 'inactive', label: 'Chưa nộp bài' },
  { value: 'all', label: 'Tất cả' },
];

export const STUDENT_SORT_OPTIONS: { value: StudentActivitySort; label: string }[] = [
  { value: 'attempts:desc', label: 'Nộp nhiều bài nhất' },
  { value: 'attempts:asc', label: 'Nộp ít bài nhất' },
  { value: 'lastAttemptAt:desc', label: 'Nộp bài gần đây nhất' },
  { value: 'lrAverage:desc', label: 'Điểm LR cao nhất' },
  { value: 'studyMinutes:desc', label: 'Làm bài lâu nhất' },
  { value: 'fullName:asc', label: 'Họ tên A → Z' },
];

export const EXAM_SORT_OPTIONS: { value: ExamUsageSort; label: string }[] = [
  { value: 'submitted:desc', label: 'Nhiều lượt nộp nhất' },
  { value: 'started:desc', label: 'Nhiều lượt bắt đầu nhất' },
  { value: 'completionRate:asc', label: 'Tỉ lệ nộp thấp nhất' },
  { value: 'averageScore:desc', label: 'Điểm TB cao nhất' },
  { value: 'publishedAt:desc', label: 'Xuất bản gần đây' },
  { value: 'title:asc', label: 'Tên đề A → Z' },
];

export const QUESTION_SORT_OPTIONS: { value: QuestionUsageSort; label: string }[] = [
  { value: 'answered:desc', label: 'Nhiều lượt trả lời nhất' },
  { value: 'scorePercent:asc', label: 'Nhiều học viên sai nhất' },
  { value: 'scorePercent:desc', label: 'Tỉ lệ đúng cao nhất' },
  { value: 'code:asc', label: 'Mã câu A → Z' },
];

/** Màu thanh tỉ lệ đúng: < 50% đỏ, < 70% vàng, còn lại xanh */
export function scoreTone(value: number | null): string {
  if (value === null) return 'bg-border';
  if (value < 50) return 'bg-destructive';
  if (value < 70) return 'bg-warning';
  return 'bg-skill-listening';
}

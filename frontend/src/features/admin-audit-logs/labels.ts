import {
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Download,
  History,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { ExportAuditLogsDto, ListAuditLogsApiArg, RoleCode } from '@/api/generated';
import { msg, type Msg } from '@/i18n';
import { localDateTimeFormat } from '@/i18n/format';

export type AuditLogSort = NonNullable<ListAuditLogsApiArg['sort']>;
export type AuditExportFormat = NonNullable<ExportAuditLogsDto['format']>;

// Giờ hiển thị theo Việt Nam, server lưu UTC
const TIME_ZONE = 'Asia/Ho_Chi_Minh';

export const ROLE_META: Record<RoleCode, { label: Msg; pill: string }> = {
  ADMIN: { label: msg('Quản trị viên'), pill: 'bg-warning-soft text-on-warning-soft' },
  TEACHER: { label: msg('Giáo viên'), pill: 'bg-skill-speaking-soft text-skill-speaking-ink' },
  STUDENT: { label: msg('Học viên'), pill: 'bg-accent text-brand' },
};

interface ActionMeta {
  icon: LucideIcon;
  /** Màu nền + chữ của huy hiệu hành động */
  tone: string;
}

/** Biểu tượng, màu theo phần sau dấu chấm của action (user.lock → lock) */
const ACTION_TONES: Record<string, ActionMeta> = {
  lock: { icon: Lock, tone: 'bg-danger-soft text-destructive' },
  unlock: { icon: LockOpen, tone: 'bg-success-soft text-success' },
  create: { icon: Plus, tone: 'bg-success-soft text-success' },
  delete: { icon: Trash2, tone: 'bg-danger-soft text-destructive' },
  update: { icon: Pencil, tone: 'bg-accent text-brand' },
  override: { icon: ClipboardCheck, tone: 'bg-skill-speaking-soft text-skill-speaking-ink' },
  reset: { icon: RotateCcw, tone: 'bg-warning-soft text-on-warning-soft' },
  export: { icon: Download, tone: 'bg-background text-foreground' },
  approve: { icon: CircleCheck, tone: 'bg-success-soft text-success' },
  reject: { icon: CircleX, tone: 'bg-danger-soft text-destructive' },
};
const DEFAULT_ACTION: ActionMeta = { icon: History, tone: 'bg-background text-foreground' };

export function actionMeta(action: string): ActionMeta {
  return ACTION_TONES[action.split('.')[1] ?? ''] ?? DEFAULT_ACTION;
}

export const SORT_OPTIONS: { value: AuditLogSort; label: Msg }[] = [
  { value: 'createdAt:desc', label: msg('Mới nhất trước') },
  { value: 'createdAt:asc', label: msg('Cũ nhất trước') },
];

/** Tên trường trong before/after/meta */
const FIELD_LABELS: Record<string, Msg> = {
  // Người dùng
  fullName: msg('Họ tên'),
  status: msg('Trạng thái'),
  targetScore: msg('Điểm mục tiêu'),
  organization: msg('Đơn vị công tác'),
  specialization: msg('Chuyên môn'),
  // Hồ sơ giáo viên
  applicationStatus: msg('Trạng thái hồ sơ'),
  accountStatus: msg('Trạng thái tài khoản'),
  teacherId: msg('Mã giáo viên'),
  // Bài chấm
  grader: msg('Người chấm'),
  score: msg('Điểm'),
  maxScore: msg('Điểm tối đa'),
  criteria: msg('Điểm tiêu chí'),
  feedback: msg('Nhận xét'),
  // Chương trình thi, chủ đề
  code: msg('Mã'),
  name: msg('Tên'),
  category: msg('Loại'),
  isActive: msg('Đang dùng'),
  parts: msg('Part'),
  description: msg('Mô tả'),
  subject: msg('Chương trình thi'),
  // Ghi chú kiến thức
  title: msg('Tiêu đề'),
  content: msg('Nội dung'),
  // Cấu hình hệ thống
  listening: msg('Bảng Listening'),
  reading: msg('Bảng Reading'),
  speaking: msg('Bảng Speaking'),
  writing: msg('Bảng Writing'),
  dailyBudget: msg('Tổng lượt AI mỗi ngày'),
  explainDailyLimit: msg('Lượt giải thích mỗi học viên / ngày'),
  swGradingReservedPercent: msg('Giữ riêng cho chấm Speaking/Writing (%)'),
  swGradingDailyLimit: msg('Câu Speaking/Writing được chấm mỗi học viên / ngày'),
  analysisDailyLimit: msg('Lượt phân tích năng lực mỗi học viên / ngày'),
  chatDailyLimit: msg('Tin hỏi trợ giảng AI mỗi học viên / ngày'),
  retentionDays: msg('Số ngày giữ bản ghi âm'),
  group: msg('Nhóm cấu hình'),
  // Thông tin thêm
  reason: msg('Lý do'),
  attemptId: msg('Mã bài làm'),
  skill: msg('Kỹ năng'),
  part: msg('Part'),
  format: msg('Định dạng tệp'),
  rows: msg('Số dòng'),
  filters: msg('Điều kiện lọc'),
  from: msg('Từ thời điểm'),
  to: msg('Đến thời điểm'),
  q: msg('Từ khóa'),
  action: msg('Hành động'),
  entity: msg('Đối tượng'),
  entityId: msg('Mã đối tượng'),
  actorId: msg('Người thực hiện'),
};

export const fieldLabel = (key: string) => FIELD_LABELS[key] ?? key;

/** Giá trị dạng mã (enum) đổi sang chữ dễ đọc */
const VALUE_LABELS: Record<string, Msg> = {
  ACTIVE: msg('Hoạt động'),
  LOCKED: msg('Đã khóa'),
  PENDING_VERIFICATION: msg('Chờ xác minh email'),
  PENDING_APPROVAL: msg('Chờ duyệt'),
  AI: msg('AI'),
  TEACHER: msg('Giáo viên'),
  DONE: msg('Đã chấm'),
  PENDING: msg('Chờ chấm'),
  FAILED: msg('Chấm lỗi'),
  LISTENING: msg('Listening'),
  READING: msg('Reading'),
  SPEAKING: msg('Speaking'),
  WRITING: msg('Writing'),
  GRAMMAR: msg('Ngữ pháp'),
  VOCABULARY: msg('Từ vựng'),
  STRATEGY: msg('Chiến lược làm bài'),
  scoring: msg('Quy đổi điểm'),
  ai: msg('Hạn mức AI'),
  recording: msg('Ghi âm Speaking'),
  csv: msg('CSV'),
  xlsx: msg('Excel'),
};

/** Trường có giá trị trùng mã với trường khác nhưng nghĩa khác (PENDING của hồ sơ ≠ của bài chấm) */
const FIELD_VALUE_LABELS: Record<string, Record<string, Msg>> = {
  applicationStatus: {
    PENDING: msg('Chờ duyệt'),
    APPROVED: msg('Đã duyệt'),
    REJECTED: msg('Bị từ chối'),
  },
};

export const valueLabel = (value: string, field?: string) =>
  (field && FIELD_VALUE_LABELS[field]?.[value]) ?? VALUE_LABELS[value] ?? value;

/** "22/11/2026 · 14:03:05": nhật ký cần đến giây để truy vết */
export function formatAuditTime(iso: string): { date: string; time: string } {
  const date = new Date(iso);
  return {
    date: localDateTimeFormat({
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: TIME_ZONE,
    }).format(date),
    time: localDateTimeFormat({
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZone: TIME_ZONE,
    }).format(date),
  };
}

/** Ngày hôm nay theo giờ Việt Nam, dạng yyyy-MM-dd (giá trị của <input type="date">) */
export function todayVn(offsetDays = 0): string {
  const date = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: TIME_ZONE }).format(date);
}

/** Mã rút gọn để hiện trong bảng: 8 ký tự đầu của UUID */
export const shortId = (id: string) => id.slice(0, 8);

export const userPath = (id: string) => `/admin/users/${id}`;
export const teacherApplicationPath = (id: string) => `/admin/teacher-applications/${id}`;
export const AUDIT_LOGS_PATH = '/admin/audit-logs';

/** Link mở nhật ký đã lọc sẵn theo một đối tượng (trang chi tiết người dùng dùng) */
export const entityLogsPath = (entity: string, entityId: string) =>
  `${AUDIT_LOGS_PATH}?entity=${entity}&entityId=${entityId}`;

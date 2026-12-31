import type { Level } from '@/api/generated';
import { msg, t, type Msg } from '@/i18n';
import { localDateTimeFormat } from '@/i18n/format';

// Giờ hiển thị theo Việt Nam (kế hoạch Mục 8.2), server lưu UTC
const TIME_ZONE = 'Asia/Ho_Chi_Minh';

export function formatDate(iso: string): string {
  // "12/09/2026": luôn đủ 2 chữ số ngày/tháng và 4 chữ số năm
  return localDateTimeFormat({
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}

// "07/10/2026 · 14:20"
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const day = localDateTimeFormat({
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: TIME_ZONE,
  }).format(date);
  const time = localDateTimeFormat({
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TIME_ZONE,
  }).format(date);
  return `${day} · ${time}`;
}

export const LEVEL_LABELS: Record<Level, Msg> = {
  BEGINNER: msg('Sơ cấp'),
  INTERMEDIATE: msg('Trung cấp'),
  ADVANCED: msg('Nâng cao'),
};

// Lý do đăng nhập thất bại do backend ghi vào login_histories.failure_reason
const FAILURE_LABELS: Record<string, Msg> = {
  INVALID_PASSWORD: msg('Sai mật khẩu'),
  TOO_MANY_ATTEMPTS: msg('Bị khóa tạm'),
  EMAIL_NOT_VERIFIED: msg('Chưa xác minh email'),
  PENDING_APPROVAL: msg('Chờ duyệt'),
  ACCOUNT_LOCKED: msg('Tài khoản bị khóa'),
  GOOGLE_NOT_ALLOWED: msg('Google chỉ dành cho học viên'),
  GOOGLE_ACCOUNT_MISMATCH: msg('Sai tài khoản Google'),
};

export function describeFailure(reason: string | null): string {
  return t((reason && FAILURE_LABELS[reason]) ?? t('Thất bại'));
}

// Thứ tự quan trọng: UA của Edge/Opera cũng chứa "Chrome", UA của Chrome chứa "Safari"
const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const SYSTEMS: [RegExp, string][] = [
  [/Windows/, 'Windows'],
  [/Android/, 'Android'],
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Mac OS X/, 'macOS'],
  [/Linux/, 'Linux'],
];

/** Đọc User-Agent thành "Chrome trên Windows", đủ để người dùng nhận ra thiết bị của mình */
export function describeUserAgent(userAgent: string | null): { label: string; mobile: boolean } {
  if (!userAgent) return { label: t('Không rõ thiết bị'), mobile: false };

  const browser =
    BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1] ?? t('Trình duyệt khác');
  const os = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];

  return {
    label: os ? t('{{browser}} trên {{os}}', { browser, os }) : browser,
    mobile: /Android|iPhone|iPod|Mobile/.test(userAgent),
  };
}

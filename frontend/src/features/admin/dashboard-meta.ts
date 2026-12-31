import type { DashboardGranularity, DashboardTrendPoint, GetOverviewApiArg } from '@/api/generated';
import { todayVn } from '@/features/admin-audit-logs/labels';
import { msg, t, type Msg } from '@/i18n';
import { localDateTimeFormat, localNumberFormat } from '@/i18n/format';

/** Kỳ xem chọn nhanh trên dashboard (không có "Hôm nay": biểu đồ chỉ còn 1 mốc) */
export const DASHBOARD_RANGES = [
  { key: '7d', label: msg('7 ngày'), days: 7 },
  { key: '30d', label: msg('30 ngày'), days: 30 },
  { key: '90d', label: msg('90 ngày'), days: 90 },
  { key: 'month', label: msg('Tháng này') },
] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number]['key'];
export const DEFAULT_RANGE: DashboardRange = '30d';

export const GRANULARITIES: { value: DashboardGranularity; label: Msg }[] = [
  { value: 'day', label: msg('Ngày') },
  { value: 'week', label: msg('Tuần') },
];

/** Kỳ dài thì gom theo tuần cho biểu đồ đỡ dày */
export function defaultGranularity(range: DashboardRange): DashboardGranularity {
  return range === '90d' ? 'week' : 'day';
}

/** Kỳ chọn nhanh → from/to (yyyy-MM-dd, giờ Việt Nam, tính cả 2 đầu) gửi API */
export function rangeToArg(range: DashboardRange): Required<GetOverviewApiArg> {
  const to = todayVn();
  const preset = DASHBOARD_RANGES.find((item) => item.key === range);
  if (preset && 'days' in preset) return { from: todayVn(-(preset.days - 1)), to };
  return { from: `${to.slice(0, 8)}01`, to };
}

export type TrendMetric = Exclude<keyof DashboardTrendPoint, 'bucket'>;

export const TREND_METRICS: { value: TrendMetric; label: Msg; unit: Msg }[] = [
  { value: 'attempts', label: msg('Lượt làm bài'), unit: msg('lượt làm bài') },
  { value: 'newUsers', label: msg('Người dùng mới'), unit: msg('người dùng mới') },
  { value: 'logins', label: msg('Lượt đăng nhập'), unit: msg('lượt đăng nhập') },
  { value: 'aiCalls', label: msg('Lượt gọi AI'), unit: msg('lượt gọi AI') },
];

const numberFormat = localNumberFormat();

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** % làm tròn 1 chữ số; null (chưa có lượt nào) → "—" */
export function formatPercent(value: number | null): string {
  return value === null ? '—' : `${numberFormat.format(value)}%`;
}

/** yyyy-MM-dd → dd/MM. Tách chuỗi trực tiếp, không qua Date để không lệch múi giờ */
export function formatBucket(bucket: string): string {
  const [, month, day] = bucket.split('-');
  return `${day}/${month}`;
}

/** Nhãn đầy đủ của một mốc cho tooltip, bảng: "24/11/2026" hoặc "Tuần từ 23/11/2026" */
export function bucketLabel(bucket: string, granularity: DashboardGranularity): string {
  const [year, month, day] = bucket.split('-');
  const date = `${day}/${month}/${year}`;
  return granularity === 'week' ? t('Tuần từ {{date}}', { date }) : date;
}

const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const timeFormat = localDateTimeFormat({
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: TIME_ZONE,
});
const dayFormat = localDateTimeFormat({
  day: '2-digit',
  month: '2-digit',
  timeZone: TIME_ZONE,
});

/** "14:03 · 24/11": thời điểm tổng hợp số liệu theo giờ Việt Nam */
export function formatGeneratedAt(iso: string): string {
  const date = new Date(iso);
  return `${timeFormat.format(date)} · ${dayFormat.format(date)}`;
}

/** Hàng chờ ở trang Duyệt giáo viên */
export const PENDING_TEACHERS_PATH = '/admin/teacher-applications';

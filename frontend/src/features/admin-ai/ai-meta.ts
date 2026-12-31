import type { AiErrorType, AiModelRole } from '@/api/generated';
import { formatNumber } from '@/features/admin/dashboard-meta';
import { msg, t, type Msg } from '@/i18n';
import { localDateTimeFormat, localNumberFormat } from '@/i18n/format';

/**
 * Các tính năng dùng AI, màu dùng chung cho biểu đồ và khối "Hôm nay". Giải thích đáp án, phân tích
 * năng lực và trợ giảng dùng chung phần không giữ cho chấm Speaking/Writing nên đứng trước
 */
export const AI_FEATURES = [
  { key: 'explanation', label: msg('Giải thích đáp án'), color: 'var(--chart-primary)' },
  { key: 'analysis', label: msg('Phân tích năng lực'), color: 'var(--skill-listening)' },
  { key: 'chat', label: msg('Trợ giảng AI'), color: 'var(--ai-chat)' },
  { key: 'swGrading', label: msg('Chấm Speaking/Writing'), color: 'var(--skill-speaking)' },
] as const;
/** Tạo vector cho kho kiến thức: hạn mức riêng, tính theo số đoạn nên không nằm trong AI_FEATURES */
export const EMBEDDING_FEATURE = {
  key: 'embedding',
  label: msg('Tạo vector kho kiến thức'),
  color: 'var(--skill-writing)',
} as const;

/** Mọi tính năng có gọi model, dùng cho biểu đồ theo kỳ */
export const CHART_FEATURES = [...AI_FEATURES, EMBEDDING_FEATURE] as const;

export type AiFeatureKey = (typeof AI_FEATURES)[number]['key'];

export const AI_ERROR_LABELS: Record<AiErrorType, { label: Msg; hint: Msg }> = {
  RATE_LIMITED: {
    label: msg('Hết lượt Google (429)'),
    hint: msg('Model hết lượt theo phút hoặc theo ngày, hệ thống chuyển sang model dự phòng'),
  },
  SERVER_ERROR: {
    label: msg('Máy chủ AI lỗi, quá tải (5xx)'),
    hint: msg('Lỗi tạm thời, đã thử lại'),
  },
  TIMEOUT: { label: msg('Quá thời gian chờ'), hint: msg('AI không trả lời kịp, đã thử lại') },
  NETWORK: {
    label: msg('Mất kết nối tới máy chủ AI'),
    hint: msg('Mạng chập chờn hoặc đứt giữa câu trả lời'),
  },
  INVALID_OUTPUT: {
    label: msg('Kết quả sai cấu trúc'),
    hint: msg('AI trả lời không đúng mẫu nên bị bỏ, đã thử lại'),
  },
  OTHER: { label: msg('Lỗi khác'), hint: msg('Key sai hoặc yêu cầu bị từ chối') },
};

export const AI_MODEL_ROLE_LABELS: Record<AiModelRole, { label: Msg; tone: string }> = {
  PRIMARY: { label: msg('Model chính'), tone: 'bg-accent text-brand' },
  FALLBACK: { label: msg('Dự phòng'), tone: 'bg-warning-soft text-on-warning-soft' },
  OTHER: { label: msg('Không còn dùng'), tone: 'bg-background text-muted-foreground' },
};

/** Ngưỡng cảnh báo khối "Hôm nay": đã dùng từ 80% tổng lượt */
export const TODAY_WARNING_RATIO = 0.8;

const compactFormat = localNumberFormat({
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** Số token lớn viết gọn: 1,2 Tr; dưới 10.000 giữ nguyên */
export function formatTokens(value: number): string {
  return value < 10_000 ? formatNumber(value) : compactFormat.format(value);
}

/** 850 ms; 2,1 giây; null → "—" */
export function formatLatency(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < 1000) return `${formatNumber(ms)} ms`;
  return t('{{ms}} giây', { ms: formatNumber(Math.round(ms / 100) / 10) });
}

const timeFormat = localDateTimeFormat({
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Ho_Chi_Minh',
});

/** Giờ làm mới hạn mức theo giờ Việt Nam: "14:00" */
export function formatResetTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

/** % đã dùng (0–100, có thể vượt 100 khi admin vừa hạ hạn mức) */
export function usedPercent(used: number, limit: number): number {
  return limit > 0 ? Math.round((used / limit) * 100) : 0;
}

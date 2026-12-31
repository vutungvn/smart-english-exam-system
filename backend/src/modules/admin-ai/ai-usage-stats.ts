import { AiCallStatus } from '../../generated/prisma/enums.js';

// Phân loại số liệu ai_usage_logs cho trang Thống kê AI (SPRINT-71). Hàm thuần để unit test

export const AI_ERROR_TYPES = [
  'RATE_LIMITED',
  'SERVER_ERROR',
  'TIMEOUT',
  'NETWORK',
  'INVALID_OUTPUT',
  'OTHER',
] as const;
/**
 * - RATE_LIMITED: Google báo hết lượt (429), AiGateway chuyển sang model dự phòng
 * - SERVER_ERROR: máy chủ AI lỗi hoặc quá tải (5xx)
 * - TIMEOUT: quá thời gian chờ
 * - NETWORK: mất kết nối tới Google, hoặc đứt giữa câu trả lời của trợ giảng
 * - INVALID_OUTPUT: model trả kết quả sai cấu trúc
 * - OTHER: lỗi khác (key sai, yêu cầu bị từ chối…)
 */
export type AiErrorType = (typeof AI_ERROR_TYPES)[number];

/** Loại lỗi của một lượt gọi không thành công */
export function errorTypeOf(status: AiCallStatus, errorCode: string | null): AiErrorType {
  if (status === AiCallStatus.INVALID_OUTPUT) return 'INVALID_OUTPUT';
  if (errorCode === '429') return 'RATE_LIMITED';
  if (errorCode === 'TIMEOUT' || errorCode === 'NETWORK') return errorCode;
  if (errorCode && /^5\d\d$/.test(errorCode)) return 'SERVER_ERROR';
  return 'OTHER';
}

export const AI_MODEL_ROLES = ['PRIMARY', 'FALLBACK', 'OTHER'] as const;
/**
 * PRIMARY: model chính · FALLBACK: model dự phòng · OTHER: model cũ đã đổi trong .env.
 * Lượt "fake" chỉ có trong thống kê khi chưa có key, lúc đó "fake" là model chính
 */
export type AiModelRole = (typeof AI_MODEL_ROLES)[number];

/** Vai trò của model theo thứ tự AiGateway đang gọi */
export function modelRoleOf(model: string, models: readonly string[]): AiModelRole {
  const index = models.indexOf(model);
  if (index === 0) return 'PRIMARY';
  if (index > 0) return 'FALLBACK';
  return 'OTHER';
}

export interface StatusErrorRow {
  status: AiCallStatus;
  errorCode: string | null;
  count: number;
}

/** Số lượt lỗi theo loại, đủ mọi loại theo thứ tự AI_ERROR_TYPES (loại không có lỗi là 0) */
export function countErrors(rows: StatusErrorRow[]): { type: AiErrorType; count: number }[] {
  const counts = new Map<AiErrorType, number>(AI_ERROR_TYPES.map((type) => [type, 0]));
  for (const row of rows) {
    if (row.status === AiCallStatus.SUCCESS) continue;
    const type = errorTypeOf(row.status, row.errorCode);
    counts.set(type, (counts.get(type) ?? 0) + row.count);
  }
  return AI_ERROR_TYPES.map((type) => ({ type, count: counts.get(type) ?? 0 }));
}

export interface ModelStatusRow {
  model: string;
  status: AiCallStatus;
  count: number;
}

/** Lượt gọi, lượt thành công của từng model; nhiều lượt nhất đứng trước */
export function countModels(
  rows: ModelStatusRow[],
  models: readonly string[],
): { model: string; role: AiModelRole; calls: number; success: number }[] {
  const byModel = new Map<string, { calls: number; success: number }>();
  for (const row of rows) {
    const entry = byModel.get(row.model) ?? { calls: 0, success: 0 };
    entry.calls += row.count;
    if (row.status === AiCallStatus.SUCCESS) entry.success += row.count;
    byModel.set(row.model, entry);
  }
  return [...byModel]
    .map(([model, entry]) => ({ model, role: modelRoleOf(model, models), ...entry }))
    .sort((a, b) => b.calls - a.calls || a.model.localeCompare(b.model));
}

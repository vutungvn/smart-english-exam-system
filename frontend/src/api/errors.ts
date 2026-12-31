import type { ErrorCode, ErrorEnvelopeDto, FieldErrorDto } from './generated';
import { t, translateFieldError, translateServerError } from '@/i18n';

// Lỗi phát sinh ở FE, không có trong ErrorCode của backend
export type ClientErrorCode = 'NETWORK_ERROR' | 'UNKNOWN_ERROR';

export interface ApiError {
  status: number | null; // null: không nhận được phản hồi hợp lệ từ server
  code: ErrorCode | ClientErrorCode;
  message: string; // theo ngôn ngữ đang chọn, để hiển thị
  /** Câu gốc của backend (luôn tiếng Việt), chỉ để phân biệt tình huống khi mã lỗi trùng nhau */
  serverMessage?: string;
  fieldErrors: FieldErrorDto[]; // chỉ có khi code = VALIDATION_ERROR
}

/**
 * Lỗi tạm thời: chưa tới được máy chủ, gửi quá nhanh (429) hoặc máy chủ đang trục trặc (5xx).
 * Dữ liệu gửi lên không sai nên giữ lại và gửi lại sau
 */
export function isTemporaryError({ status }: ApiError): boolean {
  return status === null || status === 429 || status >= 500;
}

function isErrorEnvelope(data: unknown): data is ErrorEnvelopeDto {
  return (
    typeof data === 'object' &&
    data !== null &&
    'success' in data &&
    data.success === false &&
    'error' in data
  );
}

/** Chuyển lỗi ném ra từ `unwrap()` hoặc `error` của hook RTK Query về dạng thống nhất */
export function toApiError(error: unknown): ApiError {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const data = 'data' in error ? error.data : undefined;
    if (isErrorEnvelope(data)) {
      const { code, message, details } = data.error;
      return {
        status: data.status,
        code,
        message: translateServerError(code, message),
        serverMessage: message,
        fieldErrors:
          code === 'VALIDATION_ERROR' && Array.isArray(details)
            ? (details as FieldErrorDto[]).map((item) => ({
                ...item,
                message: translateFieldError(item.message),
              }))
            : [],
      };
    }
    // FETCH_ERROR (mất mạng), PARSING_ERROR, hoặc 5xx không theo vỏ lỗi (backend tắt, proxy Vite báo lỗi)
    if (typeof error.status !== 'number' || error.status >= 500) {
      return {
        status: null,
        code: 'NETWORK_ERROR',
        message: t('Không kết nối được máy chủ, vui lòng kiểm tra mạng và thử lại'),
        fieldErrors: [],
      };
    }
  }
  return {
    status: null,
    code: 'UNKNOWN_ERROR',
    message: t('Đã có lỗi xảy ra, vui lòng thử lại sau'),
    fieldErrors: [],
  };
}

import { describe, expect, it } from 'vitest';
import { isTemporaryError, toApiError } from './errors';

const envelope = (status: number, code: string, message: string, details: unknown = null) => ({
  status,
  data: { success: false, status, error: { code, message, details } },
});

describe('toApiError', () => {
  it('đọc vỏ lỗi chuẩn của backend', () => {
    expect(
      toApiError(envelope(401, 'AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng')),
    ).toEqual({
      status: 401,
      code: 'AUTH_INVALID_CREDENTIALS',
      message: 'Email hoặc mật khẩu không đúng',
      serverMessage: 'Email hoặc mật khẩu không đúng',
      fieldErrors: [],
    });
  });

  it('chỉ lấy lỗi theo trường khi mã là VALIDATION_ERROR', () => {
    const details = [{ field: 'email', message: 'Email đã được sử dụng' }];
    expect(
      toApiError(envelope(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', details)).fieldErrors,
    ).toEqual(details);
    expect(toApiError(envelope(409, 'VERSION_CONFLICT', 'Xung đột', details)).fieldErrors).toEqual(
      [],
    );
  });

  it('mất mạng (FETCH_ERROR) hoặc 5xx không theo vỏ lỗi thì báo lỗi kết nối', () => {
    expect(toApiError({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' }).code).toBe(
      'NETWORK_ERROR',
    );
    expect(toApiError({ status: 502, data: 'Bad Gateway' })).toMatchObject({
      status: null,
      code: 'NETWORK_ERROR',
    });
  });

  it('lỗi 4xx không có vỏ lỗi hoặc lỗi lạ thì trả UNKNOWN_ERROR', () => {
    expect(toApiError({ status: 404, data: {} }).code).toBe('UNKNOWN_ERROR');
    expect(toApiError(new Error('boom')).code).toBe('UNKNOWN_ERROR');
  });
});

describe('isTemporaryError', () => {
  it('mất mạng, gửi quá nhanh (429) và lỗi máy chủ (5xx) thì gửi lại được, lỗi dữ liệu thì không', () => {
    const temporary = (error: unknown) => isTemporaryError(toApiError(error));
    expect(temporary({ status: 'FETCH_ERROR', error: 'Failed to fetch' })).toBe(true);
    expect(temporary(envelope(429, 'TOO_MANY_REQUESTS', 'Bạn thao tác quá nhanh'))).toBe(true);
    expect(temporary(envelope(500, 'INTERNAL_SERVER_ERROR', 'Lỗi hệ thống'))).toBe(true);
    expect(temporary(envelope(503, 'SERVICE_UNAVAILABLE', 'Dịch vụ tạm gián đoạn'))).toBe(true);
    expect(temporary(envelope(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', []))).toBe(false);
    expect(temporary(envelope(409, 'ATTEMPT_EXPIRED', 'Đã hết giờ'))).toBe(false);
  });
});

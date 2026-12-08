import type { UseFormSetError } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import type { ApiError } from '@/api/errors';
import { applyFieldErrors } from './form-errors';

type LoginForm = { email: string; password: string };

const validationError = (fieldErrors: ApiError['fieldErrors']): ApiError => ({
  status: 400,
  code: 'VALIDATION_ERROR',
  message: 'Dữ liệu không hợp lệ',
  fieldErrors,
});

describe('applyFieldErrors', () => {
  it('gắn lỗi vào ô có trên form, bỏ qua trường không hiển thị, chỉ focus ô đầu tiên', () => {
    const setError = vi.fn<UseFormSetError<LoginForm>>();
    const applied = applyFieldErrors<LoginForm>(
      validationError([
        { field: 'email', message: 'Email đã được sử dụng' },
        { field: 'token', message: 'Token sai' },
        { field: 'password', message: 'Mật khẩu yếu' },
      ]),
      setError,
      ['email', 'password'],
    );

    expect(applied).toBe(true);
    expect(setError).toHaveBeenCalledTimes(2);
    expect(setError).toHaveBeenNthCalledWith(
      1,
      'email',
      { type: 'server', message: 'Email đã được sử dụng' },
      { shouldFocus: true },
    );
    expect(setError).toHaveBeenNthCalledWith(
      2,
      'password',
      { type: 'server', message: 'Mật khẩu yếu' },
      { shouldFocus: false },
    );
  });

  it('trả false khi không gắn được lỗi nào để nơi gọi hiện lỗi chung', () => {
    const setError = vi.fn<UseFormSetError<LoginForm>>();
    expect(applyFieldErrors<LoginForm>(validationError([]), setError, ['email'])).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});

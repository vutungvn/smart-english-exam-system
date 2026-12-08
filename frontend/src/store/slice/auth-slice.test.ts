import { describe, expect, it } from 'vitest';
import { makeUser } from '@/test/fixtures';
import {
  authSlice,
  selectAuthStatus,
  selectCurrentUser,
  sessionCleared,
  sessionReceived,
  userUpdated,
  type AuthState,
} from './auth-slice';

const { reducer } = authSlice;
const session = { accessToken: 'access-token', expiresIn: 900, user: makeUser() };

describe('authSlice', () => {
  it('mới mở app thì ở trạng thái restoring (đang khôi phục phiên)', () => {
    expect(reducer(undefined, { type: 'init' })).toEqual({
      status: 'restoring',
      accessToken: null,
      user: null,
    });
  });

  it('sessionReceived lưu token và người dùng', () => {
    const state = reducer(undefined, sessionReceived(session));
    expect(state).toEqual({
      status: 'authenticated',
      accessToken: 'access-token',
      user: session.user,
    });
  });

  it('sessionCleared đưa về khách, xóa token', () => {
    const loggedIn = reducer(undefined, sessionReceived(session));
    expect(reducer(loggedIn, sessionCleared())).toEqual({
      status: 'guest',
      accessToken: null,
      user: null,
    });
  });

  it('userUpdated chỉ đổi tên, ảnh đại diện, giữ nguyên phần còn lại', () => {
    const loggedIn = reducer(undefined, sessionReceived(session));
    const state = reducer(loggedIn, userUpdated({ fullName: 'Trần Bình' }));
    expect(state.user).toEqual({ ...session.user, fullName: 'Trần Bình' });
    expect(state.accessToken).toBe('access-token');
  });

  it('userUpdated khi chưa đăng nhập thì không làm gì', () => {
    const guest = reducer(undefined, sessionCleared());
    expect(reducer(guest, userUpdated({ fullName: 'X' }))).toEqual(guest);
  });

  it('selector đọc đúng nhánh auth của store', () => {
    const auth: AuthState = reducer(undefined, sessionReceived(session));
    expect(selectAuthStatus({ auth })).toBe('authenticated');
    expect(selectCurrentUser({ auth })).toBe(auth.user);
  });
});

import { describe, expect, it } from 'vitest';
import { getChangePasswordPath, getUserHomePath, TEACHER_APPLICATION_PATH } from './home-path';

describe('home-path', () => {
  it('mỗi vai trò về đúng khu vực của mình', () => {
    expect(getUserHomePath({ role: 'STUDENT', pendingApproval: false })).toBe('/app');
    expect(getUserHomePath({ role: 'TEACHER', pendingApproval: false })).toBe('/teacher');
    expect(getUserHomePath({ role: 'ADMIN', pendingApproval: false })).toBe('/admin');
  });

  it('giáo viên chưa được duyệt chỉ vào được trang trạng thái hồ sơ', () => {
    expect(getUserHomePath({ role: 'TEACHER', pendingApproval: true })).toBe(
      TEACHER_APPLICATION_PATH,
    );
  });

  it('trang đổi mật khẩu nằm dưới khu vực của vai trò', () => {
    expect(getChangePasswordPath('ADMIN')).toBe('/admin/profile/password');
  });
});

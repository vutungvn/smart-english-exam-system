import type { AuthSessionUser } from '@/api/generated';

/** Người dùng mẫu: mặc định học viên đã đăng nhập bình thường, ghi đè trường cần thử */
export function makeUser(overrides: Partial<AuthSessionUser> = {}): AuthSessionUser {
  return {
    id: 'user-1',
    email: 'hocvien@example.com',
    fullName: 'Nguyễn Minh Anh',
    avatarUrl: null,
    role: 'STUDENT',
    mustChangePassword: false,
    pendingApproval: false,
    permissions: [],
    ...overrides,
  };
}

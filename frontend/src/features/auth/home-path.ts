import type { AuthSessionUser, RoleCode } from '@/api/generated';
import { useAppSelector } from '@/hooks/hooks';
import { selectCurrentUser } from '@/store/slice/auth-slice';

// Gốc khu vực của từng vai trò (kế hoạch Mục 8.1): học viên /app, giáo viên /teacher, admin /admin.
// Trang hồ sơ, đổi mật khẩu nằm dưới gốc này: /app/profile, /teacher/profile...
const AREA_PATHS: Record<RoleCode, string> = {
  STUDENT: '/app',
  TEACHER: '/teacher',
  ADMIN: '/admin',
};

/**
 * Trang trạng thái hồ sơ: nơi duy nhất phiên hạn chế của giáo viên chưa được duyệt vào được
 * (backend cũng chặn API khác bằng 403 AUTH_ACCOUNT_PENDING_APPROVAL)
 */
export const TEACHER_APPLICATION_PATH = '/teacher/application';

export function getHomePath(role: RoleCode): string {
  return AREA_PATHS[role];
}

/** Trang chủ của người đang đăng nhập: giáo viên chưa được duyệt chỉ có trang trạng thái hồ sơ */
export function getUserHomePath(user: Pick<AuthSessionUser, 'role' | 'pendingApproval'>): string {
  return user.pendingApproval ? TEACHER_APPLICATION_PATH : AREA_PATHS[user.role];
}

/** Trang Đổi mật khẩu của vai trò; tài khoản bị buộc đổi mật khẩu chỉ được ở trang này */
export function getChangePasswordPath(role: RoleCode): string {
  return `${AREA_PATHS[role]}/profile/password`;
}

/** Gốc khu vực của người đang đăng nhập; dùng cho link dùng chung giữa các vai trò (hồ sơ, menu) */
export function useAreaPath(): string {
  const user = useAppSelector(selectCurrentUser);
  return user ? AREA_PATHS[user.role] : '/app';
}

// Trang người dùng định vào trước khi bị chuyển sang Đăng nhập (RequireAuth gắn vào location.state)
export interface RedirectState {
  from?: string;
}

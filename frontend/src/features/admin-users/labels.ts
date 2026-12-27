import type {
  AdminUserDetail,
  ListAdminUsersApiArg,
  ManagedRole,
  UserStatus,
} from '@/api/generated';
import { msg, type Msg } from '@/i18n';

export type AdminUserSort = NonNullable<ListAdminUsersApiArg['sort']>;

export const MANAGED_ROLES: ManagedRole[] = ['STUDENT', 'TEACHER'];

// Thứ tự hiện trong ô lọc trạng thái
export const USER_STATUSES: UserStatus[] = [
  'ACTIVE',
  'PENDING_VERIFICATION',
  'PENDING_APPROVAL',
  'LOCKED',
];

export const ROLE_META: Record<ManagedRole, { label: Msg; pill: string }> = {
  STUDENT: { label: msg('Học viên'), pill: 'bg-accent text-brand-deep' },
  TEACHER: { label: msg('Giáo viên'), pill: 'bg-skill-speaking-soft text-skill-speaking-ink' },
};

export const STATUS_META: Record<UserStatus, { label: Msg; pill: string; dot: string }> = {
  ACTIVE: {
    label: msg('Hoạt động'),
    pill: 'bg-success-soft text-success',
    dot: 'bg-skill-listening',
  },
  PENDING_VERIFICATION: {
    label: msg('Chờ xác minh email'),
    pill: 'bg-warning-soft text-on-warning-soft',
    dot: 'bg-warning',
  },
  PENDING_APPROVAL: {
    label: msg('Chờ duyệt'),
    pill: 'bg-accent text-brand-deep',
    dot: 'bg-primary',
  },
  LOCKED: {
    label: msg('Đã khóa'),
    pill: 'bg-danger-soft text-on-danger-soft',
    dot: 'bg-destructive',
  },
};

export const SORT_OPTIONS: { value: AdminUserSort; label: Msg }[] = [
  { value: 'createdAt:desc', label: msg('Mới tạo nhất') },
  { value: 'createdAt:asc', label: msg('Cũ nhất') },
  { value: 'lastLoginAt:desc', label: msg('Đăng nhập gần đây') },
  { value: 'fullName:asc', label: msg('Tên A → Z') },
];

/**
 * Trạng thái sau khi mở khóa, khớp quy tắc ở backend (admin-users.rules.ts): tài khoản bị khóa lúc
 * còn chờ xác minh email hoặc chờ duyệt thì quay về đúng bước đó, không thành Hoạt động
 */
export function statusAfterUnlock(
  user: Pick<AdminUserDetail, 'emailVerifiedAt' | 'teacher'>,
): UserStatus {
  if (!user.emailVerifiedAt) return 'PENDING_VERIFICATION';
  if (user.teacher && !user.teacher.isApproved) return 'PENDING_APPROVAL';
  return 'ACTIVE';
}

export const userPath = (id: string) => `/admin/users/${id}`;

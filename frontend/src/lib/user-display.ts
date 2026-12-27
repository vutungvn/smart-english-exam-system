import type { RoleCode } from '@/api/generated';
import { msg, type Msg } from '@/i18n';

export const ROLE_LABELS: Record<RoleCode, Msg> = {
  STUDENT: msg('Học viên'),
  TEACHER: msg('Giáo viên'),
  ADMIN: msg('Quản trị viên'),
};

// Chữ cái đầu của 2 từ cuối trong họ tên, dùng cho avatar: "Nguyễn Minh Anh" → "MA"
export function getInitials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

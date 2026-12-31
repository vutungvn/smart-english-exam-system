import {
  BookOpen,
  ChartNoAxesColumn,
  LayoutDashboard,
  LibraryBig,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { msg, type Msg } from '@/i18n';

export interface AdminNavItem {
  /** Đường dẫn tương đối với /admin; rỗng là trang Tổng quan */
  path: string;
  label: Msg;
  icon: LucideIcon;
  /** Chưa làm, mục "nên có": sidebar hiện mờ kèm "Sắp có", không có route */
  comingSoon?: boolean;
}

export interface AdminNavSection {
  title?: Msg;
  items: AdminNavItem[];
}

export const ADMIN_HOME = '/admin';

/** Menu khu vực quản trị (kế hoạch Mục 8.1, Epic SPRINT-16) */
export const ADMIN_NAV: AdminNavSection[] = [
  { items: [{ path: '', label: msg('Tổng quan'), icon: LayoutDashboard }] },
  {
    title: msg('Người dùng'),
    items: [
      { path: 'users', label: msg('Người dùng'), icon: Users },
      { path: 'teacher-applications', label: msg('Duyệt giáo viên'), icon: UserCheck },
      { path: 'roles', label: msg('Vai trò & quyền'), icon: Shield },
    ],
  },
  {
    title: msg('Nội dung & hệ thống'),
    items: [
      { path: 'subjects', label: msg('Chương trình thi & chủ đề'), icon: BookOpen },
      { path: 'knowledge', label: msg('Kho kiến thức'), icon: LibraryBig },
      { path: 'settings', label: msg('Cấu hình hệ thống'), icon: Settings },
      { path: 'ai-usage', label: msg('Thống kê AI'), icon: Sparkles },
      { path: 'reports', label: msg('Báo cáo'), icon: ChartNoAxesColumn },
      { path: 'audit-logs', label: msg('Nhật ký kiểm toán'), icon: ScrollText },
    ],
  },
];

export function adminPath(path: string): string {
  return path ? `${ADMIN_HOME}/${path}` : ADMIN_HOME;
}

/**
 * TẠM: mục đã có trong menu nhưng chưa làm trang, hiện "đang phát triển" trong layout.
 * Làm xong trang nào thì xóa path đó khỏi đây và khai báo route thật trong router
 */
export const ADMIN_PLACEHOLDERS: string[] = [];

export function adminNavItem(path: string): AdminNavItem | undefined {
  return ADMIN_NAV.flatMap((section) => section.items).find((item) => item.path === path);
}

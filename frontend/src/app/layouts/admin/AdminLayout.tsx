import { ScrollText, UserCheck, Users } from 'lucide-react';
import { ADMIN_HOME, ADMIN_NAV, adminPath } from '@/features/admin/admin-nav';
import { AppShell, type SidebarSlotProps } from '../shared/AppShell';
import { AppSidebar, type SidebarSection } from '../shared/AppSidebar';
import { AppTopbar } from '../shared/AppTopbar';
import type { SearchTarget } from '../shared/TopbarSearch';

const SECTIONS: SidebarSection[] = ADMIN_NAV.map((section) =>
  section.items.map(({ path, label, icon, comingSoon }) => ({
    to: adminPath(path),
    label,
    icon,
    comingSoon,
    end: path === '', // Tổng quan chỉ sáng ở đúng /admin
  })),
);
const SECTION_TITLES = ADMIN_NAV.map((section) => section.title);

const SEARCH_TARGETS: SearchTarget[] = [
  {
    to: adminPath('users'),
    noun: 'người dùng',
    label: 'Người dùng',
    hint: 'Theo họ tên, email',
    icon: Users,
  },
  {
    to: adminPath('teacher-applications'),
    noun: 'hồ sơ giáo viên',
    label: 'Hồ sơ giáo viên',
    hint: 'Hồ sơ chờ duyệt, theo họ tên, email',
    icon: UserCheck,
  },
  {
    to: adminPath('audit-logs'),
    noun: 'nhật ký',
    label: 'Nhật ký kiểm toán',
    hint: 'Theo họ tên, email người thực hiện',
    icon: ScrollText,
  },
];

// Khung khu vực quản trị `/admin/*`
export function AdminLayout() {
  return (
    <AppShell
      ariaLabel="Menu quản trị"
      renderSidebar={(props) => <AdminSidebar {...props} />}
      renderTopbar={(onOpenSidebar) => (
        <AppTopbar
          homePath={ADMIN_HOME}
          searchTargets={SEARCH_TARGETS}
          onOpenSidebar={onOpenSidebar}
        />
      )}
    />
  );
}

function AdminSidebar(props: SidebarSlotProps) {
  return (
    <AppSidebar
      {...props}
      homePath={ADMIN_HOME}
      subtitle="Khu vực quản trị"
      ariaLabel="Khu vực quản trị"
      sections={SECTIONS}
      sectionTitles={SECTION_TITLES}
    />
  );
}

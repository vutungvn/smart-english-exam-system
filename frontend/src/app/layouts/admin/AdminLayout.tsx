import { ScrollText, UserCheck, Users } from 'lucide-react';
import { ADMIN_HOME, ADMIN_NAV, adminPath } from '@/features/admin/admin-nav';
import { AppShell, type SidebarSlotProps } from '../shared/AppShell';
import { AppSidebar, type SidebarSection } from '../shared/AppSidebar';
import { AppTopbar } from '../shared/AppTopbar';
import type { SearchTarget } from '../shared/TopbarSearch';
import { msg, useTranslation } from '@/i18n';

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
    noun: msg('người dùng'),
    label: msg('Người dùng'),
    hint: msg('Theo họ tên, email'),
    icon: Users,
  },
  {
    to: adminPath('teacher-applications'),
    noun: msg('hồ sơ giáo viên'),
    label: msg('Hồ sơ giáo viên'),
    hint: msg('Hồ sơ chờ duyệt, theo họ tên, email'),
    icon: UserCheck,
  },
  {
    to: adminPath('audit-logs'),
    noun: msg('nhật ký'),
    label: msg('Nhật ký kiểm toán'),
    hint: msg('Theo họ tên, email người thực hiện'),
    icon: ScrollText,
  },
];

// Khung khu vực quản trị `/admin/*`
export function AdminLayout() {
  const { t } = useTranslation();
  return (
    <AppShell
      ariaLabel={t('Menu quản trị')}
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
  const { t } = useTranslation();
  return (
    <AppSidebar
      {...props}
      homePath={ADMIN_HOME}
      subtitle={t('Khu vực quản trị')}
      ariaLabel={t('Khu vực quản trị')}
      sections={SECTIONS}
      sectionTitles={SECTION_TITLES}
    />
  );
}

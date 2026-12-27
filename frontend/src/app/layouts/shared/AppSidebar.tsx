import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { X, type LucideIcon } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { useCan, type PermissionCode } from '@/features/auth/permissions';
import { cn } from '@/lib/utils';
import type { SidebarSlotProps } from './AppShell';
import { useTranslation, type Msg } from '@/i18n';

export interface SidebarItem {
  to: string;
  label: Msg;
  icon: LucideIcon;
  end?: boolean; // chỉ sáng khi đúng đường dẫn (mục trang chủ)
  badge?: string;
  badgeTone?: 'brand' | 'ai' | 'muted';
  /** Chưa làm: hiện mờ kèm nhãn "Sắp có", không bấm được */
  comingSoon?: boolean;
  /** Cần quyền này mới hiện mục (ma trận quyền do admin cấu hình) */
  permission?: PermissionCode;
}

/** Nhóm mục; nhóm sau có đường kẻ ngăn cách */
export type SidebarSection = SidebarItem[];

/** Mục khớp đường dẫn hiện tại: đúng đường dẫn, hoặc là trang con (trừ mục có end) */
function matches(item: SidebarItem, pathname: string): boolean {
  if (pathname === item.to) return true;
  return !item.end && pathname.startsWith(`${item.to}/`);
}

/**
 * Chỉ một mục sáng: mục khớp dài nhất. /teacher/assessments/agreement sáng "Độ lệch AI chấm" chứ
 * không sáng cả "Chấm lại bài"; /teacher/assessments/<id> vẫn sáng "Chấm lại bài"
 */
function activeItemPath(sections: SidebarSection[], pathname: string): string | undefined {
  return sections
    .flat()
    .filter((item) => !item.comingSoon && matches(item, pathname))
    .sort((a, b) => b.to.length - a.to.length)[0]?.to;
}

interface AppSidebarProps extends SidebarSlotProps {
  homePath: string;
  subtitle?: string;
  ariaLabel: string;
  sections: SidebarSection[];
  /** Tiêu đề nhỏ của từng nhóm theo cùng thứ tự `sections`; nhóm không có tiêu đề để undefined */
  sectionTitles?: (Msg | undefined)[];
  footer?: ReactNode;
}

const BADGE_TONES = {
  brand: 'bg-primary text-white',
  ai: 'bg-highlight text-navy',
  muted: 'bg-navy-surface text-navy-muted',
} as const;

const itemClass = 'flex min-h-11 items-center gap-3 rounded-full px-4 py-2 text-sm font-semibold';

// Sidebar dùng chung: học viên, giáo viên, admin chỉ khác danh sách mục, tiêu đề nhóm và phần chân
export function AppSidebar({
  homePath,
  subtitle,
  ariaLabel,
  sections,
  sectionTitles,
  footer,
  onNavigate,
  onClose,
}: AppSidebarProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const can = useCan();
  // Ẩn mục không có quyền; giữ chỗ nhóm rỗng để sectionTitles vẫn khớp chỉ số
  const visibleSections = sections.map((items) =>
    items.filter((item) => !item.permission || can(item.permission)),
  );
  const activePath = activeItemPath(visibleSections, pathname);
  return (
    <aside className="flex h-full w-68 flex-col bg-navy text-white">
      <div className="flex h-20 shrink-0 items-center justify-between gap-2 px-5">
        <BrandLogo to={homePath} subtitle={subtitle} inverse />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng menu')}
            className="flex size-11 items-center justify-center rounded-lg text-navy-muted hover:bg-navy-surface hover:text-white"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      <nav
        aria-label={ariaLabel}
        className="flex-1 overflow-y-auto px-4 py-3 [scrollbar-color:var(--navy-surface)_transparent]"
      >
        {visibleSections.map((items, index) => {
          if (items.length === 0) return null;
          const title = sectionTitles?.[index];
          return (
            <div
              key={index}
              className={cn(index > 0 && (title ? 'mt-5' : 'mt-4 border-t border-white/10 pt-4'))}
            >
              {title && (
                <p className="mb-2 px-4 text-xs font-semibold tracking-wider text-navy-muted uppercase">
                  {t(title)}
                </p>
              )}
              <ul className="space-y-1">
                {items.map((item) => (
                  <li key={item.to}>
                    <SidebarLink
                      item={item}
                      active={item.to === activePath}
                      onNavigate={onNavigate}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      {footer && <div className="shrink-0 p-5 tiny:hidden">{footer}</div>}
    </aside>
  );
}

function SidebarLink({
  item,
  active,
  onNavigate,
}: {
  item: SidebarItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const Icon = item.icon;

  if (item.comingSoon) {
    return (
      <span aria-disabled className={cn(itemClass, 'cursor-not-allowed text-navy-muted/60')}>
        <Icon className="size-5 shrink-0" />
        <span className="flex-1">{t(item.label)}</span>
        <span
          className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', BADGE_TONES.muted)}
        >
          {t('Sắp có')}
        </span>
      </span>
    );
  }

  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        itemClass,
        'transition-colors',
        active ? 'bg-primary text-white' : 'text-navy-muted hover:bg-navy-surface hover:text-white',
      )}
    >
      <Icon className="size-5 shrink-0" />
      <span className="flex-1">{t(item.label)}</span>
      {item.badge && (
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[11px] font-bold',
            BADGE_TONES[item.badgeTone ?? 'brand'],
          )}
        >
          {item.badge}
        </span>
      )}
    </Link>
  );
}

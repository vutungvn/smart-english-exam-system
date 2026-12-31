import { Link } from 'react-router';
import { DropdownMenu } from 'radix-ui';
import { ChevronDown, KeyRound, LogOut, UserRound } from 'lucide-react';
import { UserAvatar } from '@/components/UserAvatar';
import { useAreaPath } from '@/features/auth/home-path';
import { useLogout } from '@/features/auth/hooks/use-logout';
import { useAppSelector } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { ROLE_LABELS } from '@/lib/user-display';
import { selectCurrentUser } from '@/store/slice/auth-slice';
import { msg, useTranslation } from '@/i18n';

const itemClass =
  'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50';

// Đường dẫn tương đối với gốc khu vực của vai trò (/app, /teacher)
const ACCOUNT_LINKS = [
  {
    path: '/profile',
    icon: UserRound,
    label: msg('Hồ sơ cá nhân'),
    hint: msg('Họ tên, ảnh đại diện'),
  },
  {
    path: '/profile/password',
    icon: KeyRound,
    label: msg('Đổi mật khẩu'),
    hint: msg('Cập nhật mật khẩu đăng nhập'),
  },
];

// Menu tài khoản ở thanh trên (dùng chung mọi vai trò): Radix lo bàn phím, Esc và bấm ra ngoài để đóng
export function UserMenu() {
  const { t } = useTranslation();
  const user = useAppSelector(selectCurrentUser);
  const areaPath = useAreaPath();
  const { logout, isLoggingOut } = useLogout();
  const fullName = user?.fullName ?? t('Tài khoản');

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={t('Tài khoản {{fullName}}', { fullName })}
          className="group flex h-11 items-center gap-2.5 rounded-xl px-1.5 text-left lg:bg-card lg:shadow-card transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-primary/30 data-[state=open]:bg-accent sm:pr-2.5"
        >
          <UserAvatar fullName={fullName} avatarUrl={user?.avatarUrl} className="size-8 text-xs" />
          <span className="hidden max-w-40 truncate text-sm font-semibold text-foreground sm:block">
            {fullName}
          </span>
          <ChevronDown className="hidden size-4 text-subtle transition-transform duration-200 group-data-[state=open]:rotate-180 sm:block" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 w-72 rounded-2xl border border-border bg-card p-2 shadow-xl shadow-navy/10 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <DropdownMenu.Label className="flex items-center gap-3 rounded-xl bg-accent/70 p-3">
            <UserAvatar
              fullName={fullName}
              avatarUrl={user?.avatarUrl}
              className="size-11 border-2 border-primary"
            />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-foreground">{fullName}</span>
              {user && (
                <>
                  <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
                  <span className="mt-1.5 inline-flex rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-brand">
                    {t(ROLE_LABELS[user.role])}
                  </span>
                </>
              )}
            </span>
          </DropdownMenu.Label>

          <DropdownMenu.Separator className="my-2 h-px bg-border" />

          {ACCOUNT_LINKS.map(({ path, icon: Icon, label, hint }) => (
            <DropdownMenu.Item
              key={path}
              asChild
              className={cn(
                itemClass,
                'text-foreground data-highlighted:bg-accent data-highlighted:text-brand',
              )}
            >
              <Link to={areaPath + path}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{t(label)}</span>
                  <span className="block truncate text-xs text-subtle">{t(hint)}</span>
                </span>
              </Link>
            </DropdownMenu.Item>
          ))}

          <DropdownMenu.Separator className="my-2 h-px bg-border" />

          <DropdownMenu.Item
            disabled={isLoggingOut}
            onSelect={() => void logout()}
            className={cn(
              itemClass,
              'font-medium text-destructive data-highlighted:bg-danger-soft',
            )}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-danger-soft">
              <LogOut className="size-4" />
            </span>
            {t('Đăng xuất')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

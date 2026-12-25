import { Menu, Search } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { LanguageMenu, ThemeMenu } from './TopbarPreferences';
import { UserMenu } from './UserMenu';

interface AppTopbarProps {
  homePath: string; // logo dẫn về trang chủ của khu vực
  searchPlaceholder: string;
  onOpenSidebar: () => void;
}

// Thanh trên dùng chung cho các khu vực sau đăng nhập
export function AppTopbar({ homePath, searchPlaceholder, onOpenSidebar }: AppTopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 bg-white px-4 shadow-card sm:px-6 lg:h-20 lg:bg-background/90 lg:px-8 lg:shadow-none lg:backdrop-blur-md">
      <button
        type="button"
        onClick={onOpenSidebar}
        aria-label="Mở menu"
        className="flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-accent hover:text-brand lg:hidden"
      >
        <Menu className="size-5" />
      </button>

      {/* Màn < sm ẩn ô tìm kiếm, hiện icon logo để người dùng biết đang ở đâu */}
      <div className="sm:hidden">
        <BrandLogo to={homePath} compact />
      </div>

      {/* TẠM: chưa có tìm kiếm toàn cục, mỗi trang danh sách có ô tìm kiếm riêng */}
      <label className="relative hidden max-w-96 flex-1 sm:block">
        <span className="sr-only">{searchPlaceholder}</span>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
        <input
          type="search"
          placeholder={searchPlaceholder}
          className="h-11 w-full rounded-xl bg-surface-low pr-4 pl-10 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary lg:bg-white lg:shadow-card"
        />
      </label>

      <div className="ml-auto flex items-center gap-1 sm:gap-3">
        <LanguageMenu />
        <ThemeMenu />

        <NotificationBell />

        <UserMenu />
      </div>
    </header>
  );
}

import { Menu } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { ThemeMenu } from '@/components/theme/ThemeMenu';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { LanguageMenu } from '@/components/LanguageMenu';
import { TopbarSearch, type SearchTarget } from './TopbarSearch';
import { UserMenu } from './UserMenu';
import { useTranslation } from '@/i18n';

interface AppTopbarProps {
  homePath: string; // logo dẫn về trang chủ của khu vực
  searchTargets: SearchTarget[]; // nơi tìm được từ ô tìm nhanh, mục đầu là mặc định
  onOpenSidebar: () => void;
}

// Thanh trên dùng chung cho các khu vực sau đăng nhập
export function AppTopbar({ homePath, searchTargets, onOpenSidebar }: AppTopbarProps) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 bg-card px-4 shadow-card sm:px-6 lg:h-20 lg:bg-background/90 lg:px-8 lg:shadow-none lg:backdrop-blur-md">
      <button
        type="button"
        onClick={onOpenSidebar}
        aria-label={t('Mở menu')}
        className="flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-accent hover:text-brand lg:hidden"
      >
        <Menu className="size-5" />
      </button>

      {/* Màn < sm ẩn ô tìm kiếm, hiện icon logo để người dùng biết đang ở đâu */}
      <div className="sm:hidden">
        <BrandLogo to={homePath} compact />
      </div>

      <TopbarSearch targets={searchTargets} />

      <div className="ml-auto flex items-center gap-1 sm:gap-3">
        <LanguageMenu />
        <ThemeMenu />

        <NotificationBell />

        <UserMenu />
      </div>
    </header>
  );
}

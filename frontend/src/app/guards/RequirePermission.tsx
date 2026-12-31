import { Outlet } from 'react-router';
import { ShieldOff } from 'lucide-react';
import { ButtonLink } from '@/components/ButtonLink';
import { useAreaPath } from '@/features/auth/home-path';
import { useHasPermission, type PermissionCode } from '@/features/auth/permissions';
import { useTranslation } from '@/i18n';

// Đặt bên trong RequireRole. Thiếu quyền thì hiện thông báo ngay trong layout thay vì để trang gọi
// API rồi nhận 403. Chỉ để ẩn giao diện; server mới là nơi kiểm tra quyền thật
export function RequirePermission({ permission }: { permission: PermissionCode }) {
  return useHasPermission(permission) ? <Outlet /> : <NoPermissionPage />;
}

export function NoPermissionPage() {
  const { t } = useTranslation();
  const home = useAreaPath();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card px-6 py-16 text-center">
      <title>{t('Không có quyền truy cập – Smart English Exam')}</title>
      <span className="flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-destructive">
        <ShieldOff className="size-7" />
      </span>
      <h1 className="mt-5 text-2xl font-bold text-foreground">
        {t('Bạn không có quyền truy cập')}
      </h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        {t(
          'Quản trị viên đã tắt chức năng này với tài khoản của bạn. Nếu cần sử dụng, hãy liên hệ quản trị viên.',
        )}
      </p>
      <ButtonLink to={home} className="mt-6 w-auto px-6">
        {t('Về trang chủ')}
      </ButtonLink>
    </div>
  );
}

import type { AuthSessionUser } from '@/api/generated';
import { getUserHomePath } from '@/features/auth/home-path';
import { useAppSelector } from '@/hooks/hooks';
import { selectAuthStatus, selectCurrentUser } from '@/store/slice/auth-slice';
import { useTranslation } from '@/i18n';

type LandingSession =
  | { state: 'loading' | 'guest' } // loading: đang khôi phục phiên khi vừa mở trang
  | { state: 'signed-in'; user: AuthSessionUser; homePath: string; enterLabel: string };

// Landing mở cho mọi người; đã đăng nhập thì các nút Đăng nhập/Đăng ký đổi thành nút vào trang học
export function useLandingSession(): LandingSession {
  const { t } = useTranslation();
  const status = useAppSelector(selectAuthStatus);
  const user = useAppSelector(selectCurrentUser);

  if (status === 'authenticated' && user) {
    return {
      state: 'signed-in',
      user,
      homePath: getUserHomePath(user),
      enterLabel: user.pendingApproval
        ? t('Xem hồ sơ duyệt')
        : user.role === 'STUDENT'
          ? t('Vào học ngay')
          : t('Vào trang quản lý'),
    };
  }
  return { state: status === 'restoring' ? 'loading' : 'guest' };
}

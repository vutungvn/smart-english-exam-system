import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query';
import { History, Lock, LockOpen, Mail, Pencil, ShieldAlert, UserX } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useGetAdminUserQuery } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { UserAvatar } from '@/components/UserAvatar';
import { adminPath } from '@/features/admin/admin-nav';
import { entityLogsPath } from '@/features/admin-audit-logs/labels';
import {
  EmptyState,
  ErrorState,
  SuccessBanner,
} from '@/features/question-bank/components/ListStates';
import { cn } from '@/lib/utils';
import { AccountInfoCard, RoleProfileCard } from '../components/DetailCards';
import { LoginHistoryCard } from '../components/LoginHistoryCard';
import { RoleBadge, StatusBadge } from '../components/UserBadges';
import { EditUserDialog, LockUserDialog, UnlockUserDialog } from '../components/UserDialogs';
import { useTranslation } from '@/i18n';

const LIST_PATH = adminPath('users');
const outlineButton = 'h-11 rounded-xl bg-card px-4';

// Trang chi tiết người dùng `/admin/users/:id`: thông tin, hồ sơ theo vai trò, lịch sử đăng nhập
export function AdminUserDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { data, error, isLoading, refetch } = useGetAdminUserQuery(id ?? skipToken);
  const user = data?.data;
  const [dialog, setDialog] = useState<'edit' | 'lock' | 'unlock' | null>(null);
  const [flash, setFlash] = useState<string>();

  const breadcrumbs = [
    { label: t('Người dùng'), to: LIST_PATH },
    { label: user?.fullName ?? t('Chi tiết') },
  ];

  if (isLoading) return <DetailSkeleton />;

  if (!user) {
    const apiError = error ? toApiError(error) : undefined;
    const notFound =
      apiError?.code === 'USER_NOT_FOUND' || apiError?.code === 'ADMIN_ACCOUNT_PROTECTED';
    return (
      <div className="space-y-6">
        <title>{t('Người dùng – Smart English Exam')}</title>
        <PageHeader
          breadcrumbs={breadcrumbs}
          title={t('Chi tiết người dùng')}
          description={t('Thông tin tài khoản và lịch sử đăng nhập')}
        />
        <section className="surface-card">
          {notFound ? (
            <EmptyState
              icon={apiError.code === 'ADMIN_ACCOUNT_PROTECTED' ? ShieldAlert : UserX}
              title={
                apiError.code === 'ADMIN_ACCOUNT_PROTECTED'
                  ? t('Không xem được tài khoản quản trị')
                  : t('Không tìm thấy người dùng')
              }
              description={
                apiError.code === 'ADMIN_ACCOUNT_PROTECTED'
                  ? t('Trang này chỉ quản lý tài khoản học viên và giáo viên.')
                  : t('Tài khoản không tồn tại hoặc đường dẫn không đúng.')
              }
            >
              <ButtonLink to={LIST_PATH} className="h-11 w-auto px-5">
                {t('Về danh sách người dùng')}
              </ButtonLink>
            </EmptyState>
          ) : (
            <ErrorState
              message={apiError?.message ?? t('Không tải được dữ liệu')}
              onRetry={() => void refetch()}
            />
          )}
        </section>
      </div>
    );
  }

  const locked = user.status === 'LOCKED';
  const done = (message: string) => {
    setDialog(null);
    setFlash(message);
  };

  return (
    <div className="space-y-6">
      <title>
        {t('{{fullName}} – Người dùng – Smart English Exam', { fullName: user.fullName })}
      </title>
      <PageHeader
        breadcrumbs={breadcrumbs}
        backTo={{ label: t('Danh sách người dùng'), to: LIST_PATH }}
        title={t('Chi tiết người dùng')}
        description={t('Thông tin tài khoản, hồ sơ và lịch sử đăng nhập')}
        actions={
          <Link
            to={entityLogsPath('user', user.id)}
            className={cn(buttonVariants({ variant: 'outline' }), outlineButton, 'font-semibold')}
          >
            <History />
            {t('Nhật ký thao tác')}
          </Link>
        }
      />

      {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}

      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <UserAvatar
              fullName={user.fullName}
              avatarUrl={user.avatarUrl}
              className="size-16 text-xl sm:size-20 sm:text-2xl"
            />
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold text-foreground sm:text-2xl">
                {user.fullName}
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="size-4 shrink-0" />
                <span className="truncate">{user.email}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <RoleBadge role={user.role} />
                <StatusBadge status={user.status} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:flex sm:shrink-0">
            <Button variant="outline" className={outlineButton} onClick={() => setDialog('edit')}>
              <Pencil />
              {t('Sửa thông tin')}
            </Button>
            {locked ? (
              <Button className="h-11 rounded-xl px-4" onClick={() => setDialog('unlock')}>
                <LockOpen />
                {t('Mở khóa')}
              </Button>
            ) : (
              <Button
                variant="outline"
                className={`${outlineButton} border-destructive/30 text-destructive hover:bg-danger-soft hover:text-destructive`}
                onClick={() => setDialog('lock')}
              >
                <Lock />
                {t('Khóa tài khoản')}
              </Button>
            )}
          </div>
        </div>

        {locked && (
          <div
            role="status"
            className="mt-5 flex items-start gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-on-danger-soft"
          >
            <Lock className="mt-0.5 size-4 shrink-0" />
            <p>
              <span className="font-semibold">{t('Tài khoản đang bị khóa.')}</span>{' '}
              {t(
                'Người dùng không đăng nhập được cho tới khi được mở khóa. Lý do khóa được ghi trong nhật ký kiểm toán.',
              )}
            </p>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <AccountInfoCard user={user} />
          <RoleProfileCard user={user} />
        </div>
        <div className="lg:col-span-7">
          <LoginHistoryCard userId={user.id} />
        </div>
      </div>

      <EditUserDialog
        user={dialog === 'edit' ? user : null}
        onClose={() => setDialog(null)}
        onDone={done}
      />
      <LockUserDialog
        user={dialog === 'lock' ? user : null}
        onClose={() => setDialog(null)}
        onDone={done}
      />
      <UnlockUserDialog
        user={dialog === 'unlock' ? user : null}
        onClose={() => setDialog(null)}
        onDone={done}
      />
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <div className="h-16 w-1/3 animate-pulse rounded-xl bg-border/60" />
      <div className="h-32 animate-pulse rounded-3xl bg-border/60" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-3xl bg-border/60 lg:col-span-5" />
        <div className="h-80 animate-pulse rounded-3xl bg-border/60 lg:col-span-7" />
      </div>
    </div>
  );
}

import { useSearchParams } from 'react-router';
import { Lock, Shield, Users } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useListAdminRolesQuery, type AdminRoleItem, type RoleCode } from '@/api/generated';
import { PageHeader } from '@/components/PageHeader';
import { ErrorState } from '@/features/question-bank/components/ListStates';
import { cn } from '@/lib/utils';
import { RoleMatrixCard } from '../components/RoleMatrixCard';
import { ROLE_TONES } from '../labels';
import { useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

const DEFAULT_ROLE: RoleCode = 'TEACHER';

/** Trang Vai trò & quyền `/admin/roles`: chọn vai trò, xem/sửa ma trận quyền (Admin chỉ xem) */
export function AdminRolesPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { data, error, isLoading, refetch } = useListAdminRolesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const roles = data?.data ?? [];
  const selectedCode = (params.get('role') as RoleCode | null) ?? DEFAULT_ROLE;
  const selected = roles.find((role) => role.code === selectedCode) ?? roles[0];

  const select = (role: AdminRoleItem) =>
    setParams(role.code === DEFAULT_ROLE ? {} : { role: role.code }, { replace: true });

  return (
    <div className="space-y-6">
      <title>{t('Vai trò & quyền – Smart English Exam')}</title>
      <PageHeader
        title={t('Vai trò & quyền')}
        description={t(
          'Bật, tắt từng thao tác của Giáo viên và Học viên. Thay đổi có hiệu lực ngay, không cần đăng nhập lại.',
        )}
      />

      {isLoading ? (
        <div aria-hidden className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-border/60" />
          ))}
        </div>
      ) : error && !data ? (
        <section className="surface-card">
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        </section>
      ) : (
        <>
          <div
            role="tablist"
            aria-label={t('Vai trò')}
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            {roles.map((role) => (
              <RoleCard
                key={role.id}
                role={role}
                active={role.id === selected?.id}
                onSelect={() => select(role)}
              />
            ))}
          </div>
          {selected && <RoleMatrixCard key={selected.id} roleId={selected.id} />}
        </>
      )}
    </div>
  );
}

function RoleCard({
  role,
  active,
  onSelect,
}: {
  role: AdminRoleItem;
  active: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const percent = role.totalCount ? Math.round((role.grantedCount / role.totalCount) * 100) : 0;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      className={cn(
        'flex flex-col rounded-3xl border bg-card p-5 shadow-card text-left transition-all outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-primary/30',
        active ? 'border-primary ring-2 ring-primary/20' : 'border-transparent',
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex size-9 items-center justify-center rounded-xl',
            ROLE_TONES[role.code],
          )}
        >
          <Shield className="size-5" />
        </span>
        <span className="font-bold text-foreground">{t(role.name)}</span>
        {role.fixed && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-foreground">
            <Lock className="size-3" />
            {t('Cố định')}
          </span>
        )}
      </div>
      {role.description && (
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{t(role.description)}</p>
      )}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between text-xs text-subtle">
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" />
            {t('{{userCount}} người dùng', {
              userCount: role.userCount.toLocaleString(currentLocale()),
            })}
          </span>
          <span>
            <span className="font-semibold text-foreground tabular-nums">
              {role.grantedCount}/{role.totalCount}
            </span>{' '}
            {t('quyền')}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
          <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </button>
  );
}

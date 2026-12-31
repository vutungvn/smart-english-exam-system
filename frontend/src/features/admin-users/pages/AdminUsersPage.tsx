import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useExportAdminUsersMutation,
  useListAdminUsersQuery,
  type AdminUserListItem,
  type ExportFormat,
} from '@/api/generated';
import { ExportMenu } from '@/components/ExportMenu';
import { FormAlert } from '@/components/form/FormAlert';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import {
  EmptyState,
  ErrorState,
  SuccessBanner,
} from '@/features/question-bank/components/ListStates';
import { EditUserDialog, LockUserDialog, UnlockUserDialog } from '../components/UserDialogs';
import { UserFilters } from '../components/UserFilters';
import { UserTable, UserTableSkeleton } from '../components/UserTable';
import { PAGE_SIZES, toListArg, useUserFilters } from '../hooks/use-user-filters';
import { useTranslation } from '@/i18n';

type Action = { kind: 'edit' | 'lock' | 'unlock'; user: AdminUserListItem };

const FORMAT_NAMES: Record<ExportFormat, string> = { xlsx: 'Excel', csv: 'CSV' };

// Trang Quản lý người dùng `/admin/users`: học viên và giáo viên (admin không nằm trong danh sách)
export function AdminUsersPage() {
  const { t } = useTranslation();
  const { filters, update, hasFilters, clear } = useUserFilters();
  const { data, error, isLoading, isFetching, refetch } = useListAdminUsersQuery(
    toListArg(filters),
  );
  const [action, setAction] = useState<Action | null>(null);
  const [flash, setFlash] = useState<string>();
  const [exportUsers, { isLoading: exporting }] = useExportAdminUsersMutation();
  const [exportError, setExportError] = useState<string>();

  const meta = data?.meta;
  // Đang ở trang cuối mà số người giảm (lọc theo trạng thái rồi khóa/mở): lùi về trang có dữ liệu
  useEffect(() => {
    if (meta && meta.totalPages > 0 && filters.page > meta.totalPages) {
      update({ page: meta.totalPages });
    }
  }, [meta, filters.page, update]);

  const users = data?.data ?? [];
  const closeAction = () => setAction(null);
  const done = (message: string) => {
    setAction(null);
    setFlash(message);
  };
  const target = (kind: Action['kind']) => (action?.kind === kind ? action.user : null);

  // Xuất đúng bộ lọc và thứ tự đang xem (không phân trang)
  const handleExport = async (format: ExportFormat) => {
    setFlash(undefined);
    setExportError(undefined);
    const { q, role, status, sort } = toListArg(filters);
    try {
      await exportUsers({ q, role, status, sort, format }).unwrap();
      setFlash(
        t('Đã tải xuống danh sách người dùng dạng {{fileType}}.', {
          fileType: FORMAT_NAMES[format],
        }),
      );
    } catch (err) {
      setExportError(toApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <title>{t('Người dùng – Smart English Exam')}</title>
      <PageHeader
        title={t('Người dùng')}
        description={t(
          'Quản lý tài khoản học viên và giáo viên: tìm kiếm, chỉnh sửa, khóa hoặc mở khóa.',
        )}
        actions={
          <ExportMenu
            label={t('Xuất danh sách')}
            exporting={exporting}
            disabled={!meta || meta.total === 0}
            onExport={(format) => void handleExport(format)}
          />
        }
      />

      {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}
      {exportError && <FormAlert message={exportError} onClose={() => setExportError(undefined)} />}

      <UserFilters filters={filters} hasFilters={hasFilters} onChange={update} onClear={clear} />

      <section aria-label={t('Danh sách người dùng')} className="overflow-hidden surface-card">
        <div className="flex items-center gap-3 px-5 py-4 sm:px-6">
          <h2 className="text-lg font-semibold text-foreground">{t('Danh sách người dùng')}</h2>
          {meta && (
            <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-brand-deep tabular-nums">
              {t('{{total}} người dùng', { total: meta.total })}
            </span>
          )}
        </div>

        {isLoading ? (
          <UserTableSkeleton rows={Math.min(filters.limit, 6)} />
        ) : error && !data ? (
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        ) : users.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title={t('Không có người dùng phù hợp')}
              description={t('Thử bỏ bớt điều kiện lọc hoặc đổi từ khóa tìm kiếm.')}
            >
              <button
                type="button"
                onClick={clear}
                className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-accent"
              >
                {t('Xóa bộ lọc')}
              </button>
            </EmptyState>
          ) : (
            <EmptyState
              icon={Users}
              title={t('Chưa có người dùng nào')}
              description={t('Học viên và giáo viên tự đăng ký tài khoản sẽ hiện ở đây.')}
            />
          )
        ) : (
          <UserTable
            users={users}
            fetching={isFetching}
            onEdit={(user) => setAction({ kind: 'edit', user })}
            onLock={(user) => setAction({ kind: 'lock', user })}
            onUnlock={(user) => setAction({ kind: 'unlock', user })}
          />
        )}
      </section>

      {meta && meta.total > 0 && (
        <div className="surface-card px-5 py-4 sm:px-6">
          <Pagination
            page={filters.page}
            totalPages={meta.totalPages}
            limit={filters.limit}
            pageSizes={PAGE_SIZES}
            onPageChange={(page) => update({ page })}
            onLimitChange={(limit) => update({ limit })}
          />
        </div>
      )}

      <EditUserDialog user={target('edit')} onClose={closeAction} onDone={done} />
      <LockUserDialog user={target('lock')} onClose={closeAction} onDone={done} />
      <UnlockUserDialog user={target('unlock')} onClose={closeAction} onDone={done} />
    </div>
  );
}

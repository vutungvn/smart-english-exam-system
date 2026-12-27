import { useEffect } from 'react';
import { ClipboardCheck, Inbox, UserCheck } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useListTeacherApplicationsQuery } from '@/api/generated';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { SearchInput } from '@/features/exams/components/SearchInput';
import { SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { ApplicationTable, ApplicationTableSkeleton } from '../components/ApplicationTable';
import { PAGE_SIZES, toListArg, useApplicationFilters } from '../hooks/use-application-filters';
import { QUEUE_OPTIONS } from '../labels';
import { useTranslation } from '@/i18n';

// Trang Duyệt giáo viên `/admin/teacher-applications`: hàng chờ duyệt và các hồ sơ đã xét
export function AdminTeacherApplicationsPage() {
  const { t } = useTranslation();
  const { filters, update } = useApplicationFilters();
  const { data, error, isLoading, isFetching, refetch } = useListTeacherApplicationsQuery(
    toListArg(filters),
  );
  // Số hồ sơ chờ duyệt hiện trên tab, kể cả khi đang xem tab Đã xét
  const { data: pendingCount } = useListTeacherApplicationsQuery({ queue: 'PENDING', limit: 1 });

  const meta = data?.meta;
  // Đang ở trang cuối mà số hồ sơ giảm (vừa duyệt xong vài hồ sơ): lùi về trang có dữ liệu
  useEffect(() => {
    if (meta && meta.totalPages > 0 && filters.page > meta.totalPages) {
      update({ page: meta.totalPages });
    }
  }, [meta, filters.page, update]);

  const applications = data?.data ?? [];
  const pending = filters.queue === 'PENDING';
  const pendingTotal = pendingCount?.meta.total;

  return (
    <div className="space-y-6">
      <title>{t('Duyệt giáo viên – Smart English Exam')}</title>
      <PageHeader
        title={t('Duyệt giáo viên')}
        description={t(
          'Xem hồ sơ giáo viên tự đăng ký, duyệt để mở khu giáo viên hoặc từ chối kèm lý do.',
        )}
      />

      <section aria-label={t('Bộ lọc hồ sơ')} className="surface-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <SegmentedControl
            label={t('Danh sách')}
            value={filters.queue}
            onChange={(queue) => update({ queue: queue ?? 'PENDING' })}
            options={QUEUE_OPTIONS.map((option) => ({
              value: option.value,
              label:
                option.value === 'PENDING' && pendingTotal ? (
                  <span className="inline-flex items-center gap-1.5">
                    {t(option.label)}
                    <span className="rounded-full bg-primary px-1.5 text-[11px] leading-4.5 font-bold text-white tabular-nums">
                      {pendingTotal}
                    </span>
                  </span>
                ) : (
                  t(option.label)
                ),
            }))}
            className="flex lg:w-72"
          />
          <SearchInput
            value={filters.q}
            onSearch={(q) => update({ q })}
            placeholder={t('Tìm theo họ tên hoặc email giáo viên…')}
            className="lg:flex-1"
          />
        </div>
      </section>

      <section aria-label={t('Danh sách hồ sơ')} className="overflow-hidden surface-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            {pending ? (
              <UserCheck className="size-5 text-primary" />
            ) : (
              <ClipboardCheck className="size-5 text-primary" />
            )}
            {pending ? t('Hồ sơ chờ duyệt') : t('Hồ sơ đã xét')}
          </h2>
          {meta && (
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{meta.total}</span> {t('hồ sơ')}
            </span>
          )}
        </div>

        {pending && (
          <p className="border-b border-border bg-surface-low px-5 py-2.5 text-xs text-muted-foreground">
            {t('Hồ sơ gửi sớm nhất ở trên cùng. Giáo viên chưa xác minh email chưa hiện ở đây.')}
          </p>
        )}

        {isLoading ? (
          <ApplicationTableSkeleton rows={Math.min(filters.limit, 6)} />
        ) : error && !data ? (
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        ) : applications.length === 0 ? (
          filters.q ? (
            <EmptyState
              title={t('Không có hồ sơ phù hợp')}
              description={t('Thử đổi từ khóa tìm kiếm hoặc chuyển sang danh sách còn lại.')}
            >
              <button
                type="button"
                onClick={() => update({ q: undefined })}
                className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-accent"
              >
                {t('Xóa từ khóa')}
              </button>
            </EmptyState>
          ) : pending ? (
            <EmptyState
              icon={Inbox}
              title={t('Không có hồ sơ nào đang chờ duyệt')}
              description={t(
                'Khi giáo viên đăng ký và xác minh email, hồ sơ sẽ hiện ở đây và bạn nhận được thông báo.',
              )}
            />
          ) : (
            <EmptyState
              icon={ClipboardCheck}
              title={t('Chưa xét hồ sơ nào')}
              description={t('Hồ sơ đã duyệt hoặc đã từ chối sẽ hiện ở đây.')}
            />
          )
        ) : (
          <ApplicationTable
            applications={applications}
            queue={filters.queue}
            fetching={isFetching}
          />
        )}

        {meta && meta.total > 0 && (
          <div className="border-t border-border px-5 py-4">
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
      </section>
    </div>
  );
}

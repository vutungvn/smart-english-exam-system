import { useState } from 'react';
import { Link } from 'react-router';
import { BarChart3, Clock, LogIn, Send, Target, UserPlus, Users } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useExportStudentActivityMutation,
  useGetStudentActivityReportQuery,
  useListStudentActivityQuery,
  type DashboardGranularity,
  type GetOverviewApiArg,
  type StudentActivity,
  type StudentActivityRow,
  type StudentActivitySort,
} from '@/api/generated';
import { ExportMenu } from '@/components/ExportMenu';
import { FormAlert } from '@/components/form/FormAlert';
import { Pagination } from '@/components/Pagination';
import { formatNumber, GRANULARITIES } from '@/features/admin/dashboard-meta';
import { StatusBadge } from '@/features/admin-users/components/UserBadges';
import { userPath } from '@/features/admin-users/labels';
import { SearchInput } from '@/features/exams/components/SearchInput';
import { formatDate, formatDateTime } from '@/features/profile/format';
import {
  EmptyState,
  ErrorState,
  SuccessBanner,
} from '@/features/question-bank/components/ListStates';
import { FilterSelect, SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { cn } from '@/lib/utils';
import { useExportFeedback } from '../hooks/use-export-feedback';
import {
  ACTIVITY_OPTIONS,
  formatMinutes,
  formatValue,
  PAGE_SIZES,
  STUDENT_SORT_OPTIONS,
} from '../report-meta';
import { ActivityTrendChart } from './ReportCharts';
import {
  ChartEmpty,
  DataTable,
  KPI_GRID,
  KpiSkeleton,
  KpiTile,
  ReportCard,
  TableSkeleton,
  type Column,
} from './ReportUi';
import { msg, t, useTranslation } from '@/i18n';

interface TableFilters {
  q?: string;
  activity: StudentActivity;
  sort: StudentActivitySort;
  page: number;
  limit: number;
}

const INITIAL: TableFilters = { activity: 'active', sort: 'attempts:desc', page: 1, limit: 10 };

const COLUMNS: Column<StudentActivityRow>[] = [
  {
    key: 'student',
    header: msg('Học viên'),
    className: 'max-w-64',
    cell: (row) => (
      <div className="min-w-0">
        <Link
          to={userPath(row.userId)}
          className="block truncate font-semibold text-foreground hover:text-brand"
        >
          {row.fullName}
        </Link>
        <p className="truncate text-xs text-muted-foreground">{row.email}</p>
      </div>
    ),
  },
  { key: 'status', header: msg('Trạng thái'), cell: (row) => <StatusBadge status={row.status} /> },
  {
    key: 'attempts',
    header: msg('Lượt nộp'),
    numeric: true,
    cell: (row) => (
      <span
        title={t('Cả đề: {{fullAttempts}} · Luyện Part: {{partAttempts}}', {
          fullAttempts: row.fullAttempts,
          partAttempts: row.partAttempts,
        })}
      >
        <span className="font-semibold text-foreground">{row.attempts}</span>
        <span className="block text-xs text-muted-foreground">
          {t('{{fullAttempts}} đề · {{partAttempts}} Part', {
            fullAttempts: row.fullAttempts,
            partAttempts: row.partAttempts,
          })}
        </span>
      </span>
    ),
  },
  { key: 'exams', header: msg('Số đề'), numeric: true, cell: (row) => row.exams },
  {
    key: 'lr',
    header: msg('LR TB / cao nhất'),
    numeric: true,
    cell: (row) =>
      row.lrAverage === null ? (
        '—'
      ) : (
        <>
          <span className="font-semibold text-foreground">{formatNumber(row.lrAverage)}</span>
          <span className="text-muted-foreground"> / {formatValue(row.lrBest)}</span>
        </>
      ),
  },
  {
    key: 'speaking',
    header: msg('Speaking TB'),
    numeric: true,
    cell: (row) => formatValue(row.speakingAverage),
  },
  {
    key: 'writing',
    header: msg('Writing TB'),
    numeric: true,
    cell: (row) => formatValue(row.writingAverage),
  },
  {
    key: 'minutes',
    header: msg('Thời gian làm bài'),
    numeric: true,
    cell: (row) => (row.studyMinutes ? formatMinutes(row.studyMinutes) : '—'),
  },
  {
    key: 'last',
    header: msg('Nộp gần nhất'),
    className: 'whitespace-nowrap',
    cell: (row) =>
      row.lastAttemptAt ? (
        <span className="tabular-nums">{formatDateTime(row.lastAttemptAt)}</span>
      ) : (
        <span className="text-subtle italic">
          {row.lastLoginAt
            ? t('Đăng nhập {{lastLoginAt}}', { lastLoginAt: formatDate(row.lastLoginAt) })
            : t('Chưa nộp bài')}
        </span>
      ),
  },
];

interface StudentActivityTabProps {
  arg: Required<GetOverviewApiArg>;
  by: DashboardGranularity;
  onByChange: (by: DashboardGranularity) => void;
}

/** Tab Hoạt động học viên: chỉ số tổng, biểu đồ lượt nộp bài, bảng từng học viên */
export function StudentActivityTab({ arg, by, onByChange }: StudentActivityTabProps) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<TableFilters>(INITIAL);
  const update = (patch: Partial<TableFilters>) =>
    setFilters((current) => ({ ...current, page: 1, ...patch }));

  const report = useGetStudentActivityReportQuery({ ...arg, granularity: by });
  const list = useListStudentActivityQuery({ ...arg, ...filters, q: filters.q || undefined });
  const [exportReport, { isLoading: exporting }] = useExportStudentActivityMutation();
  const feedback = useExportFeedback(t('báo cáo hoạt động học viên'));

  const meta = list.data?.meta;
  // Đang ở trang cuối mà kỳ/bộ lọc mới có ít trang hơn: lùi về trang có dữ liệu (chỉnh state ngay
  // trong lúc render thay vì trong effect để không render thừa một lần)
  if (meta && meta.totalPages > 0 && filters.page > meta.totalPages) {
    setFilters({ ...filters, page: meta.totalPages });
  }

  const stats = report.data?.data;
  const summary = stats?.summary;
  const rows = list.data?.data ?? [];
  const hasFilters = Boolean(filters.q) || filters.activity !== INITIAL.activity;

  const handleExport = (format: 'csv' | 'xlsx') =>
    void feedback.run(format, () =>
      exportReport({
        ...arg,
        granularity: by,
        q: filters.q || undefined,
        activity: filters.activity,
        sort: filters.sort,
        format,
      }).unwrap(),
    );

  return (
    <div className="space-y-6">
      {feedback.flash && <SuccessBanner message={feedback.flash} onClose={feedback.dismissFlash} />}
      {feedback.error && <FormAlert message={feedback.error} onClose={feedback.dismissError} />}

      {report.isLoading ? (
        <KpiSkeleton />
      ) : !summary ? (
        <section className="surface-card">
          <ErrorState
            message={report.error ? toApiError(report.error).message : t('Không tải được số liệu')}
            onRetry={() => void report.refetch()}
          />
        </section>
      ) : (
        <div
          aria-busy={report.isFetching}
          className={cn(KPI_GRID, 'transition-opacity', report.isFetching && 'opacity-60')}
        >
          <KpiTile
            label={t('Học viên có nộp bài')}
            value={formatNumber(summary.activeStudents)}
            hint={t('trên {{totalStudents}} học viên', {
              totalStudents: formatNumber(summary.totalStudents),
            })}
            icon={Users}
          />
          <KpiTile
            label={t('Học viên có đăng nhập')}
            value={formatNumber(summary.loggedInStudents)}
            hint={t('Đăng nhập ít nhất một lần trong kỳ')}
            icon={LogIn}
            tone="bg-success-soft text-success"
          />
          <KpiTile
            label={t('Học viên mới')}
            value={formatNumber(summary.newStudents)}
            hint={t('Đăng ký trong kỳ')}
            icon={UserPlus}
            tone="bg-skill-speaking-soft text-skill-speaking-ink"
          />
          <KpiTile
            label={t('Lượt nộp bài')}
            value={formatNumber(summary.submittedAttempts)}
            hint={t('TB {{attemptsPerActiveStudent}} lượt mỗi học viên', {
              attemptsPerActiveStudent: formatValue(summary.attemptsPerActiveStudent),
            })}
            icon={Send}
            tone="bg-accent text-brand-deep"
          />
          <KpiTile
            label={t('Tổng thời gian làm bài')}
            value={formatMinutes(summary.studyMinutes)}
            hint={t('Các lượt đã nộp')}
            icon={Clock}
            tone="bg-warning-soft text-on-warning-soft"
          />
          <KpiTile
            label={t('Điểm TB TOEIC LR')}
            value={formatValue(summary.lrAverage)}
            hint={t('Thang 990, lượt làm cả đề')}
            icon={Target}
            tone="bg-danger-soft text-on-danger-soft"
          />
        </div>
      )}

      <ReportCard
        title={t('Lượt nộp bài theo {{value}}', { value: by === 'day' ? t('ngày') : t('tuần') })}
        description={t(
          'Cột: lượt nộp bài · đường: số học viên có nộp bài trong mốc. Ngày theo giờ Việt Nam.',
        )}
        actions={
          <SegmentedControl
            label={t('Gom theo')}
            value={by}
            onChange={(value) => value && onByChange(value)}
            options={GRANULARITIES.map(({ value, label }) => ({ value, label: t(label) }))}
            className="flex w-32"
          />
        }
      >
        {report.isLoading ? (
          <div aria-hidden className="h-64 animate-pulse rounded-2xl bg-border/60 sm:h-72" />
        ) : !stats ? (
          <ChartEmpty
            icon={BarChart3}
            title={t('Không tải được biểu đồ')}
            description={t('Thử tải lại trang.')}
          />
        ) : stats.summary.submittedAttempts === 0 ? (
          <ChartEmpty
            icon={BarChart3}
            title={t('Chưa có lượt nộp bài trong kỳ này')}
            description={t('Học viên nộp bài thì số liệu sẽ hiện ở đây. Thử chọn kỳ dài hơn.')}
          />
        ) : (
          <div className={cn('transition-opacity', report.isFetching && 'opacity-60')}>
            <ActivityTrendChart points={stats.points} by={by} />
          </div>
        )}
      </ReportCard>

      <ReportCard
        title={t('Chi tiết theo học viên')}
        description={
          meta ? (
            <>
              <span className="font-semibold text-foreground">{meta.total}</span>{' '}
              {t('học viên phù hợp')}
            </>
          ) : (
            t('Lượt nộp bài, điểm và thời gian làm bài của từng học viên trong kỳ')
          )
        }
        actions={
          <ExportMenu
            label={t('Xuất báo cáo')}
            note={t('Excel: tóm tắt, bảng học viên, số liệu biểu đồ. CSV: bảng học viên.')}
            exporting={exporting}
            disabled={!summary}
            onExport={handleExport}
          />
        }
        bodyClassName="px-0 pb-0 sm:px-0"
      >
        <div className="flex flex-col gap-3 border-b border-border px-5 pb-4 sm:px-6 lg:flex-row lg:items-end">
          <SearchInput
            value={filters.q}
            onSearch={(q) => update({ q })}
            placeholder={t('Tìm theo họ tên hoặc email…')}
            className="lg:flex-1"
          />
          <SegmentedControl
            label={t('Lọc học viên')}
            value={filters.activity}
            onChange={(activity) => activity && update({ activity })}
            options={ACTIVITY_OPTIONS.map(({ value, label }) => ({ value, label: t(label) }))}
            className="flex lg:w-96"
          />
          <div className="lg:w-56">
            <FilterSelect
              label={t('Sắp xếp')}
              value={filters.sort}
              onChange={(value) => update({ sort: value as StudentActivitySort })}
            >
              {STUDENT_SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
            </FilterSelect>
          </div>
        </div>

        {list.isLoading ? (
          <TableSkeleton />
        ) : list.error && !list.data ? (
          <ErrorState
            message={toApiError(list.error).message}
            onRetry={() => void list.refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title={
              hasFilters ? t('Không có học viên phù hợp') : t('Chưa có học viên nộp bài trong kỳ')
            }
            description={
              hasFilters
                ? t('Thử đổi từ khóa, chọn "Tất cả" hoặc chọn kỳ dài hơn.')
                : t('Chọn "Tất cả" để xem cả học viên chưa nộp bài, hoặc chọn kỳ dài hơn.')
            }
          >
            {hasFilters && (
              <button
                type="button"
                onClick={() => setFilters(INITIAL)}
                className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-accent"
              >
                {t('Xóa bộ lọc')}
              </button>
            )}
          </EmptyState>
        ) : (
          <DataTable
            caption={t('Hoạt động của từng học viên trong kỳ')}
            columns={COLUMNS}
            rows={rows}
            rowKey={(row) => row.userId}
            fetching={list.isFetching}
            minWidth="min-w-240"
          />
        )}

        {meta && meta.total > 0 && (
          <div className="border-t border-border px-5 py-4 sm:px-6">
            <Pagination
              page={filters.page}
              totalPages={meta.totalPages}
              limit={filters.limit}
              pageSizes={PAGE_SIZES}
              onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
              onLimitChange={(limit) => update({ limit })}
            />
          </div>
        )}
      </ReportCard>
    </div>
  );
}

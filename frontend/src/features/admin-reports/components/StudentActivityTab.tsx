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
    header: 'Học viên',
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
  { key: 'status', header: 'Trạng thái', cell: (row) => <StatusBadge status={row.status} /> },
  {
    key: 'attempts',
    header: 'Lượt nộp',
    numeric: true,
    cell: (row) => (
      <span title={`Cả đề: ${row.fullAttempts} · Luyện Part: ${row.partAttempts}`}>
        <span className="font-semibold text-foreground">{row.attempts}</span>
        <span className="block text-xs text-muted-foreground">
          {row.fullAttempts} đề · {row.partAttempts} Part
        </span>
      </span>
    ),
  },
  { key: 'exams', header: 'Số đề', numeric: true, cell: (row) => row.exams },
  {
    key: 'lr',
    header: 'LR TB / cao nhất',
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
    header: 'Speaking TB',
    numeric: true,
    cell: (row) => formatValue(row.speakingAverage),
  },
  {
    key: 'writing',
    header: 'Writing TB',
    numeric: true,
    cell: (row) => formatValue(row.writingAverage),
  },
  {
    key: 'minutes',
    header: 'Thời gian làm bài',
    numeric: true,
    cell: (row) => (row.studyMinutes ? formatMinutes(row.studyMinutes) : '—'),
  },
  {
    key: 'last',
    header: 'Nộp gần nhất',
    className: 'whitespace-nowrap',
    cell: (row) =>
      row.lastAttemptAt ? (
        <span className="tabular-nums">{formatDateTime(row.lastAttemptAt)}</span>
      ) : (
        <span className="text-subtle italic">
          {row.lastLoginAt ? `Đăng nhập ${formatDate(row.lastLoginAt)}` : 'Chưa nộp bài'}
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
  const [filters, setFilters] = useState<TableFilters>(INITIAL);
  const update = (patch: Partial<TableFilters>) =>
    setFilters((current) => ({ ...current, page: 1, ...patch }));

  const report = useGetStudentActivityReportQuery({ ...arg, granularity: by });
  const list = useListStudentActivityQuery({ ...arg, ...filters, q: filters.q || undefined });
  const [exportReport, { isLoading: exporting }] = useExportStudentActivityMutation();
  const feedback = useExportFeedback('báo cáo hoạt động học viên');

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
            message={report.error ? toApiError(report.error).message : 'Không tải được số liệu'}
            onRetry={() => void report.refetch()}
          />
        </section>
      ) : (
        <div
          aria-busy={report.isFetching}
          className={cn(KPI_GRID, 'transition-opacity', report.isFetching && 'opacity-60')}
        >
          <KpiTile
            label="Học viên có nộp bài"
            value={formatNumber(summary.activeStudents)}
            hint={`trên ${formatNumber(summary.totalStudents)} học viên`}
            icon={Users}
          />
          <KpiTile
            label="Học viên có đăng nhập"
            value={formatNumber(summary.loggedInStudents)}
            hint="Đăng nhập ít nhất một lần trong kỳ"
            icon={LogIn}
            tone="bg-success-soft text-success"
          />
          <KpiTile
            label="Học viên mới"
            value={formatNumber(summary.newStudents)}
            hint="Đăng ký trong kỳ"
            icon={UserPlus}
            tone="bg-skill-speaking-soft text-skill-speaking-ink"
          />
          <KpiTile
            label="Lượt nộp bài"
            value={formatNumber(summary.submittedAttempts)}
            hint={`TB ${formatValue(summary.attemptsPerActiveStudent)} lượt mỗi học viên`}
            icon={Send}
            tone="bg-accent text-brand-deep"
          />
          <KpiTile
            label="Tổng thời gian làm bài"
            value={formatMinutes(summary.studyMinutes)}
            hint="Các lượt đã nộp"
            icon={Clock}
            tone="bg-warning-soft text-on-warning-soft"
          />
          <KpiTile
            label="Điểm TB TOEIC LR"
            value={formatValue(summary.lrAverage)}
            hint="Thang 990, lượt làm cả đề"
            icon={Target}
            tone="bg-danger-soft text-on-danger-soft"
          />
        </div>
      )}

      <ReportCard
        title={`Lượt nộp bài theo ${by === 'day' ? 'ngày' : 'tuần'}`}
        description="Cột: lượt nộp bài · đường: số học viên có nộp bài trong mốc. Ngày theo giờ Việt Nam."
        actions={
          <SegmentedControl
            label="Gom theo"
            value={by}
            onChange={(value) => value && onByChange(value)}
            options={GRANULARITIES}
            className="flex w-32"
          />
        }
      >
        {report.isLoading ? (
          <div aria-hidden className="h-64 animate-pulse rounded-2xl bg-border/60 sm:h-72" />
        ) : !stats ? (
          <ChartEmpty
            icon={BarChart3}
            title="Không tải được biểu đồ"
            description="Thử tải lại trang."
          />
        ) : stats.summary.submittedAttempts === 0 ? (
          <ChartEmpty
            icon={BarChart3}
            title="Chưa có lượt nộp bài trong kỳ này"
            description="Học viên nộp bài thì số liệu sẽ hiện ở đây. Thử chọn kỳ dài hơn."
          />
        ) : (
          <div className={cn('transition-opacity', report.isFetching && 'opacity-60')}>
            <ActivityTrendChart points={stats.points} by={by} />
          </div>
        )}
      </ReportCard>

      <ReportCard
        title="Chi tiết theo học viên"
        description={
          meta ? (
            <>
              <span className="font-semibold text-foreground">{meta.total}</span> học viên phù hợp
            </>
          ) : (
            'Lượt nộp bài, điểm và thời gian làm bài của từng học viên trong kỳ'
          )
        }
        actions={
          <ExportMenu
            label="Xuất báo cáo"
            note="Excel: tóm tắt, bảng học viên, số liệu biểu đồ. CSV: bảng học viên."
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
            placeholder="Tìm theo họ tên hoặc email…"
            className="lg:flex-1"
          />
          <SegmentedControl
            label="Lọc học viên"
            value={filters.activity}
            onChange={(activity) => activity && update({ activity })}
            options={ACTIVITY_OPTIONS}
            className="flex lg:w-96"
          />
          <div className="lg:w-56">
            <FilterSelect
              label="Sắp xếp"
              value={filters.sort}
              onChange={(value) => update({ sort: value as StudentActivitySort })}
            >
              {STUDENT_SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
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
            title={hasFilters ? 'Không có học viên phù hợp' : 'Chưa có học viên nộp bài trong kỳ'}
            description={
              hasFilters
                ? 'Thử đổi từ khóa, chọn "Tất cả" hoặc chọn kỳ dài hơn.'
                : 'Chọn "Tất cả" để xem cả học viên chưa nộp bài, hoặc chọn kỳ dài hơn.'
            }
          >
            {hasFilters && (
              <button
                type="button"
                onClick={() => setFilters(INITIAL)}
                className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-accent"
              >
                Xóa bộ lọc
              </button>
            )}
          </EmptyState>
        ) : (
          <DataTable
            caption="Hoạt động của từng học viên trong kỳ"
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

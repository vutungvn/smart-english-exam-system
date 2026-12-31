import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookCheck,
  CircleSlash,
  FileQuestion,
  FileText,
  ListChecks,
  PlayCircle,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useExportContentUsageMutation,
  useGetContentUsageReportQuery,
  useListExamUsageQuery,
  useListQuestionUsageQuery,
  type ContentUsageTable,
  type ExamUsageRow,
  type ExamUsageSort,
  type ExportFormat,
  type GetOverviewApiArg,
  type QuestionUsageRow,
  type QuestionUsageSort,
  type ScoringScale,
  type Skill,
} from '@/api/generated';
import { ExportMenu } from '@/components/ExportMenu';
import { FormAlert } from '@/components/form/FormAlert';
import { Pagination } from '@/components/Pagination';
import { formatNumber } from '@/features/admin/dashboard-meta';
import { SearchInput } from '@/features/exams/components/SearchInput';
import { formatDate } from '@/features/profile/format';
import {
  EmptyState,
  ErrorState,
  SuccessBanner,
} from '@/features/question-bank/components/ListStates';
import { FilterSelect, SegmentedControl } from '@/features/question-bank/components/FilterControls';
import {
  DIFFICULTY_META,
  partsOfSkill,
  SKILL_META,
  SKILLS,
  STATUS_META,
} from '@/features/question-bank/toeic';
import { cn } from '@/lib/utils';
import { useExportFeedback } from '../hooks/use-export-feedback';
import {
  EXAM_SORT_OPTIONS,
  EXAM_STATUS_META,
  formatPct,
  PAGE_SIZES,
  partName,
  QUESTION_SORT_OPTIONS,
  SCALE_META,
} from '../report-meta';
import { PartScoreChart, TopExamsChart } from './ReportCharts';
import {
  ChartEmpty,
  DataTable,
  KPI_GRID,
  KpiSkeleton,
  KpiTile,
  PercentBar,
  ReportCard,
  TableSkeleton,
  type Column,
} from './ReportUi';
import { msg, t, useTranslation } from '@/i18n';

interface ExamFilters {
  q?: string;
  scale?: ScoringScale;
  sort: ExamUsageSort;
  page: number;
  limit: number;
}

interface QuestionFilters {
  skill?: Skill;
  part?: number;
  sort: QuestionUsageSort;
  page: number;
  limit: number;
}

const EXAM_INITIAL: ExamFilters = { sort: 'submitted:desc', page: 1, limit: 10 };
const QUESTION_INITIAL: QuestionFilters = { sort: 'answered:desc', page: 1, limit: 10 };
const SCALES: ScoringScale[] = ['TOEIC_990', 'TOEIC_SW', 'PERCENT'];

const Pill = ({ className, children }: { className: string; children: string }) => (
  <span
    className={cn(
      'inline-flex rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
      className,
    )}
  >
    {children}
  </span>
);

const EXAM_COLUMNS: Column<ExamUsageRow>[] = [
  {
    key: 'title',
    header: msg('Đề thi'),
    className: 'max-w-72',
    cell: (row) => (
      <div className="min-w-0">
        <p className="truncate font-semibold text-foreground" title={row.title}>
          {row.title}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {t('{{authorName}} · {{questionCount}} câu', {
            authorName: row.authorName,
            questionCount: row.questionCount,
          })}
          {row.publishedAt &&
            ` ${t('· xuất bản {{publishedAt}}', { publishedAt: formatDate(row.publishedAt) })}`}
        </p>
      </div>
    ),
  },
  {
    key: 'scale',
    header: msg('Thang điểm'),
    cell: (row) => (
      <div className="flex flex-col items-start gap-1">
        <Pill className={SCALE_META[row.scoringScale].pill}>
          {t(SCALE_META[row.scoringScale].short)}
        </Pill>
        {row.status !== 'PUBLISHED' && (
          <Pill className={EXAM_STATUS_META[row.status].pill}>
            {t(EXAM_STATUS_META[row.status].label)}
          </Pill>
        )}
      </div>
    ),
  },
  {
    key: 'started',
    header: msg('Bắt đầu'),
    numeric: true,
    cell: (row) => formatNumber(row.started),
  },
  {
    key: 'submitted',
    header: msg('Đã nộp'),
    numeric: true,
    cell: (row) => (
      <span className="font-semibold text-foreground">{formatNumber(row.submitted)}</span>
    ),
  },
  {
    key: 'students',
    header: msg('Học viên'),
    numeric: true,
    cell: (row) => formatNumber(row.students),
  },
  {
    key: 'completion',
    header: msg('Tỉ lệ nộp'),
    cell: (row) => <PercentBar value={row.completionRate} />,
  },
  {
    key: 'score',
    header: msg('Điểm TB'),
    numeric: true,
    cell: (row) =>
      row.averageScore === null
        ? '—'
        : row.scoringScale === 'PERCENT'
          ? formatPct(row.averageScore)
          : formatNumber(Math.round(row.averageScore)),
  },
  {
    key: 'minutes',
    header: msg('Thời gian TB'),
    numeric: true,
    cell: (row) =>
      row.averageMinutes === null
        ? '—'
        : t('{{averageMinutes}} phút', { averageMinutes: row.averageMinutes }),
  },
];

const QUESTION_COLUMNS: Column<QuestionUsageRow>[] = [
  {
    key: 'question',
    header: msg('Câu hỏi'),
    className: 'max-w-96',
    cell: (row) => (
      <div className="min-w-0">
        <p className="line-clamp-2 text-foreground" title={row.excerpt}>
          {row.code && <span className="mr-1.5 font-mono text-xs text-brand">{row.code}</span>}
          {row.excerpt}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{row.topicName}</p>
      </div>
    ),
  },
  {
    key: 'part',
    header: msg('Part'),
    cell: (row) => (
      <span className="whitespace-nowrap" title={partName(row.skill, row.part)}>
        <Pill className={SKILL_META[row.skill].pill}>
          {`${SKILL_META[row.skill].label} P${row.part}`}
        </Pill>
      </span>
    ),
  },
  {
    key: 'meta',
    header: msg('Độ khó'),
    cell: (row) => (
      <div className="flex flex-col items-start gap-1">
        <Pill className={DIFFICULTY_META[row.difficulty].pill}>
          {t(DIFFICULTY_META[row.difficulty].label)}
        </Pill>
        {row.deleted ? (
          <Pill className="bg-danger-soft text-destructive">{t('Đã xóa')}</Pill>
        ) : (
          row.status !== 'ACTIVE' && (
            <Pill className={STATUS_META[row.status].pill}>{t(STATUS_META[row.status].label)}</Pill>
          )
        )}
      </div>
    ),
  },
  {
    key: 'answered',
    header: msg('Lượt trả lời'),
    numeric: true,
    cell: (row) => formatNumber(row.answered),
  },
  {
    key: 'score',
    header: msg('Đúng / điểm TB'),
    cell: (row) => <PercentBar value={row.scorePercent} />,
  },
];

interface ContentUsageTabProps {
  arg: Required<GetOverviewApiArg>;
}

/** Tab Sử dụng nội dung: số liệu đề, câu hỏi; biểu đồ top đề, tỉ lệ đúng theo Part; hai bảng */
export function ContentUsageTab({ arg }: ContentUsageTabProps) {
  const { t } = useTranslation();
  const [exams, setExams] = useState<ExamFilters>(EXAM_INITIAL);
  const [questions, setQuestions] = useState<QuestionFilters>(QUESTION_INITIAL);
  const [table, setTable] = useState<ContentUsageTable>('exams');

  const report = useGetContentUsageReportQuery(arg);
  const examList = useListExamUsageQuery({ ...arg, ...exams, q: exams.q || undefined });
  const questionList = useListQuestionUsageQuery({ ...arg, ...questions });
  const [exportReport, { isLoading: exporting }] = useExportContentUsageMutation();
  const feedback = useExportFeedback(t('báo cáo sử dụng nội dung'));

  const stats = report.data?.data;
  const summary = stats?.summary;

  const handleExport = (format: ExportFormat) =>
    void feedback.run(format, () =>
      exportReport({
        ...arg,
        format,
        table,
        q: exams.q || undefined,
        scale: exams.scale,
        examSort: exams.sort,
        skill: questions.skill,
        part: questions.part,
        questionSort: questions.sort,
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
            label={t('Đề có lượt làm')}
            value={formatNumber(summary.usedExams)}
            hint={t('{{publishedExams}} đề đang xuất bản', {
              publishedExams: formatNumber(summary.publishedExams),
            })}
            icon={FileText}
          />
          <KpiTile
            label={t('Lượt bắt đầu làm bài')}
            value={formatNumber(summary.startedAttempts)}
            hint={t('Tính cả lượt hủy, lượt làm dở')}
            icon={PlayCircle}
            tone="bg-accent text-brand-deep"
          />
          <KpiTile
            label={t('Tỉ lệ nộp bài')}
            value={formatPct(summary.completionRate)}
            hint={t('{{submittedAttempts}} lượt đã nộp', {
              submittedAttempts: formatNumber(summary.submittedAttempts),
            })}
            icon={BookCheck}
            tone="bg-success-soft text-success"
          />
          <KpiTile
            label={t('Câu hỏi đang dùng')}
            value={formatNumber(summary.activeQuestions)}
            hint={t('Trạng thái ACTIVE trong ngân hàng')}
            icon={FileQuestion}
            tone="bg-skill-speaking-soft text-skill-speaking-ink"
          />
          <KpiTile
            label={t('Câu có học viên trả lời')}
            value={formatNumber(summary.answeredQuestions)}
            hint={t('Trong các bài nộp trong kỳ')}
            icon={ListChecks}
            tone="bg-warning-soft text-on-warning-soft"
          />
          <KpiTile
            label={t('Câu chưa nằm trong đề nào')}
            value={formatNumber(summary.unusedQuestions)}
            hint={t('Câu đang dùng nhưng chưa được ghép đề')}
            icon={CircleSlash}
            tone="bg-danger-soft text-on-danger-soft"
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ReportCard
          title={t('Đề được làm nhiều nhất')}
          description={t('10 đề có nhiều lượt nộp nhất trong kỳ')}
        >
          {report.isLoading ? (
            <div aria-hidden className="h-64 animate-pulse rounded-2xl bg-border/60" />
          ) : !stats || stats.topExams.length === 0 ? (
            <ChartEmpty
              icon={BarChart3}
              title={t('Chưa có lượt làm bài trong kỳ này')}
              description={t('Thử chọn kỳ dài hơn.')}
            />
          ) : (
            <TopExamsChart exams={stats.topExams} />
          )}
        </ReportCard>

        <ReportCard
          title={t('Tỉ lệ đúng theo Part')}
          description={t(
            'Listening, Reading: tỉ lệ câu đúng · Speaking, Writing: điểm TB quy về % thang',
          )}
        >
          {report.isLoading ? (
            <div aria-hidden className="h-64 animate-pulse rounded-2xl bg-border/60" />
          ) : !stats || stats.byPart.length === 0 ? (
            <ChartEmpty
              icon={BarChart3}
              title={t('Chưa có câu trả lời trong kỳ này')}
              description={t('Học viên nộp bài thì tỉ lệ đúng từng Part sẽ hiện ở đây.')}
            />
          ) : (
            <PartScoreChart rows={stats.byPart} />
          )}
        </ReportCard>
      </div>

      <ReportCard
        title={t('Chi tiết')}
        description={t(
          'Đề thi: lượt bắt đầu trong kỳ · Câu hỏi: câu có học viên trả lời trong các bài nộp trong kỳ',
        )}
        actions={
          <ExportMenu
            label={t('Xuất báo cáo')}
            note={t('Excel: tóm tắt, đề thi, câu hỏi, theo Part. CSV: bảng đang xem.')}
            exporting={exporting}
            disabled={!summary}
            onExport={handleExport}
          />
        }
        bodyClassName="px-0 pb-0 sm:px-0"
      >
        <div className="px-5 pb-4 sm:px-6">
          <SegmentedControl
            label={t('Bảng')}
            value={table}
            onChange={(value) => value && setTable(value)}
            options={[
              { value: 'exams', label: t('Đề thi') },
              { value: 'questions', label: t('Câu hỏi') },
            ]}
            className="flex sm:w-72"
          />
        </div>
        {table === 'exams' ? (
          <ExamTable
            filters={exams}
            onChange={(patch) => setExams((current) => ({ ...current, page: 1, ...patch }))}
            onPage={(page) => setExams((current) => ({ ...current, page }))}
            onReset={() => setExams(EXAM_INITIAL)}
            list={examList}
          />
        ) : (
          <QuestionTable
            filters={questions}
            onChange={(patch) => setQuestions((current) => ({ ...current, page: 1, ...patch }))}
            onPage={(page) => setQuestions((current) => ({ ...current, page }))}
            onReset={() => setQuestions(QUESTION_INITIAL)}
            list={questionList}
          />
        )}
      </ReportCard>
    </div>
  );
}

interface ListState<T> {
  data?: { data: T[]; meta: { total: number; totalPages: number } };
  error?: unknown;
  isLoading: boolean;
  isFetching: boolean;
  refetch: () => unknown;
}

function TableBody<T>({
  list,
  page,
  limit,
  onPage,
  onLimit,
  empty,
  children,
}: {
  list: ListState<T>;
  page: number;
  limit: number;
  onPage: (page: number) => void;
  onLimit: (limit: number) => void;
  empty: ReactNode;
  children: (rows: T[]) => ReactNode;
}) {
  const { t } = useTranslation();
  const meta = list.data?.meta;
  // Trang đang xem vượt quá số trang mới (đổi kỳ): lùi về trang cuối có dữ liệu
  useEffect(() => {
    if (meta && meta.totalPages > 0 && page > meta.totalPages) onPage(meta.totalPages);
  }, [meta, page, onPage]);

  const rows = list.data?.data ?? [];
  return (
    <>
      {list.isLoading ? (
        <TableSkeleton />
      ) : list.error && !list.data ? (
        <ErrorState message={toApiError(list.error).message} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        empty
      ) : (
        children(rows)
      )}
      {meta && meta.total > 0 && (
        <div className="flex flex-col gap-2 border-t border-border px-5 py-4 sm:px-6">
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{meta.total}</span> {t('dòng')}
          </p>
          <Pagination
            page={page}
            totalPages={meta.totalPages}
            limit={limit}
            pageSizes={PAGE_SIZES}
            onPageChange={onPage}
            onLimitChange={onLimit}
          />
        </div>
      )}
    </>
  );
}

function ExamTable({
  filters,
  onChange,
  onPage,
  onReset,
  list,
}: {
  filters: ExamFilters;
  onChange: (patch: Partial<ExamFilters>) => void;
  onPage: (page: number) => void;
  onReset: () => void;
  list: ListState<ExamUsageRow>;
}) {
  const { t } = useTranslation();
  const hasFilters = Boolean(filters.q || filters.scale);
  return (
    <>
      <div className="flex flex-col gap-3 border-b border-border px-5 pb-4 sm:px-6 lg:flex-row lg:items-end">
        <SearchInput
          value={filters.q}
          onSearch={(q) => onChange({ q })}
          placeholder={t('Tìm theo tên đề…')}
          className="lg:flex-1"
        />
        <div className="grid grid-cols-2 gap-3 lg:flex lg:w-md">
          <FilterSelect
            label={t('Thang điểm')}
            value={filters.scale ?? ''}
            placeholder={t('Tất cả')}
            onChange={(value) => onChange({ scale: (value || undefined) as ScoringScale })}
          >
            {SCALES.map((scale) => (
              <option key={scale} value={scale}>
                {t(SCALE_META[scale].label)}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t('Sắp xếp')}
            value={filters.sort}
            onChange={(value) => onChange({ sort: value as ExamUsageSort })}
          >
            {EXAM_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </FilterSelect>
        </div>
      </div>
      <TableBody
        list={list}
        page={filters.page}
        limit={filters.limit}
        onPage={onPage}
        onLimit={(limit) => onChange({ limit })}
        empty={
          <EmptyState
            icon={FileText}
            title={hasFilters ? t('Không có đề phù hợp') : t('Chưa có đề nào')}
            description={
              hasFilters
                ? t('Thử đổi từ khóa hoặc thang điểm.')
                : t('Đề đã xuất bản hoặc có lượt làm sẽ hiện ở đây.')
            }
          >
            {hasFilters && (
              <button
                type="button"
                onClick={onReset}
                className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-accent"
              >
                {t('Xóa bộ lọc')}
              </button>
            )}
          </EmptyState>
        }
      >
        {(rows) => (
          <DataTable
            caption={t('Mức độ sử dụng từng đề thi trong kỳ')}
            columns={EXAM_COLUMNS}
            rows={rows}
            rowKey={(row) => row.examId}
            fetching={list.isFetching}
            minWidth="min-w-240"
          />
        )}
      </TableBody>
    </>
  );
}

function QuestionTable({
  filters,
  onChange,
  onPage,
  onReset,
  list,
}: {
  filters: QuestionFilters;
  onChange: (patch: Partial<QuestionFilters>) => void;
  onPage: (page: number) => void;
  onReset: () => void;
  list: ListState<QuestionUsageRow>;
}) {
  const { t } = useTranslation();
  const hasFilters = Boolean(filters.skill || filters.part);
  return (
    <>
      <div className="grid grid-cols-1 gap-3 border-b border-border px-5 pb-4 sm:grid-cols-3 sm:px-6">
        <FilterSelect
          label={t('Kỹ năng')}
          value={filters.skill ?? ''}
          placeholder={t('Tất cả kỹ năng')}
          // Đổi kỹ năng thì bỏ Part cũ (số Part mỗi kỹ năng khác nhau)
          onChange={(value) => onChange({ skill: (value || undefined) as Skill, part: undefined })}
        >
          {SKILLS.map((skill) => (
            <option key={skill} value={skill}>
              {SKILL_META[skill].label}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          label="Part"
          value={filters.part ? String(filters.part) : ''}
          placeholder={filters.skill ? t('Tất cả Part') : t('Chọn kỹ năng trước')}
          disabled={!filters.skill}
          onChange={(value) => onChange({ part: value ? Number(value) : undefined })}
        >
          {filters.skill &&
            partsOfSkill(filters.skill).map((rule) => (
              <option key={rule.part} value={rule.part}>
                Part {rule.part} · {rule.name}
              </option>
            ))}
        </FilterSelect>
        <FilterSelect
          label={t('Sắp xếp')}
          value={filters.sort}
          onChange={(value) => onChange({ sort: value as QuestionUsageSort })}
        >
          {QUESTION_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.label)}
            </option>
          ))}
        </FilterSelect>
      </div>
      <TableBody
        list={list}
        page={filters.page}
        limit={filters.limit}
        onPage={onPage}
        onLimit={(limit) => onChange({ limit })}
        empty={
          <EmptyState
            icon={FileQuestion}
            title={hasFilters ? t('Không có câu phù hợp') : t('Chưa có câu trả lời trong kỳ này')}
            description={
              hasFilters
                ? t('Thử chọn kỹ năng, Part khác hoặc kỳ dài hơn.')
                : t('Học viên nộp bài thì số lượt trả lời và tỉ lệ đúng từng câu sẽ hiện ở đây.')
            }
          >
            {hasFilters && (
              <button
                type="button"
                onClick={onReset}
                className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-accent"
              >
                {t('Xóa bộ lọc')}
              </button>
            )}
          </EmptyState>
        }
      >
        {(rows) => (
          <DataTable
            caption={t('Câu hỏi có học viên trả lời trong kỳ')}
            columns={QUESTION_COLUMNS}
            rows={rows}
            rowKey={(row) => row.questionId}
            fetching={list.isFetching}
            minWidth="min-w-200"
          />
        )}
      </TableBody>
      <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground sm:px-6">
        {t(
          'Câu Speaking/Writing lấy điểm chính thức: điểm giáo viên chấm lại nếu có, không thì điểm AI.',
        )}
      </p>
    </>
  );
}

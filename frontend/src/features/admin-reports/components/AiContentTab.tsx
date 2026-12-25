import { useState } from 'react';
import { Link } from 'react-router';
import {
  BarChart3,
  BookOpenText,
  CircleAlert,
  Info,
  RefreshCcw,
  Scale,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useExportAiContentMutation,
  useGetAiContentReportQuery,
  type AiContentTable,
  type AiExplanationPart,
  type AiGradingPart,
  type ExportFormat,
  type GetOverviewApiArg,
} from '@/api/generated';
import { ExportMenu } from '@/components/ExportMenu';
import { FormAlert } from '@/components/form/FormAlert';
import { formatNumber } from '@/features/admin/dashboard-meta';
import { ErrorState, SuccessBanner } from '@/features/question-bank/components/ListStates';
import { SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { cn } from '@/lib/utils';
import { useExportFeedback } from '../hooks/use-export-feedback';
import { formatPct, formatSignedPct, partName } from '../report-meta';
import { AgreementChart, GradingStatusChart } from './ReportCharts';
import {
  ChartEmpty,
  DataTable,
  KPI_GRID,
  KpiSkeleton,
  KpiTile,
  PercentBar,
  ReportCard,
  type Column,
} from './ReportUi';

const GRADING_COLUMNS: Column<AiGradingPart>[] = [
  {
    key: 'part',
    header: 'Part',
    className: 'max-w-60',
    cell: (row) => (
      <span className="font-semibold text-foreground">{partName(row.skill, row.part)}</span>
    ),
  },
  {
    key: 'assessed',
    header: 'AI nhận chấm',
    numeric: true,
    cell: (row) => formatNumber(row.assessed),
  },
  {
    key: 'status',
    header: 'Xong / chờ / lỗi',
    numeric: true,
    cell: (row) => (
      <>
        <span className="text-success">{row.done}</span> /{' '}
        <span className="text-on-warning-soft">{row.pending}</span> /{' '}
        <span className={cn(row.failed > 0 && 'font-semibold text-destructive')}>{row.failed}</span>
      </>
    ),
  },
  { key: 'failure', header: 'Tỉ lệ lỗi', numeric: true, cell: (row) => formatPct(row.failureRate) },
  {
    key: 'regrade',
    header: 'Chấm lại / phúc khảo',
    numeric: true,
    cell: (row) => `${row.regrades} / ${row.reviewRequests}`,
  },
  { key: 'teacher', header: 'GV chấm đè', numeric: true, cell: (row) => row.teacherGraded },
  {
    key: 'aiMean',
    header: 'Điểm AI TB',
    numeric: true,
    cell: (row) => formatPct(row.aiMeanPercent),
  },
  { key: 'pairs', header: 'Cặp đối chiếu', numeric: true, cell: (row) => row.blindPairs },
  {
    key: 'mae',
    header: 'Độ lệch TB',
    numeric: true,
    cell: (row) => (
      <span className="font-semibold text-foreground">{formatPct(row.maePercent)}</span>
    ),
  },
  {
    key: 'bias',
    header: 'AI cao/thấp hơn',
    numeric: true,
    cell: (row) => formatSignedPct(row.biasPercent),
  },
  {
    key: 'within',
    header: 'Lệch ≤ 1 điểm',
    numeric: true,
    cell: (row) => formatPct(row.withinOneRate),
  },
];

const EXPLANATION_COLUMNS: Column<AiExplanationPart>[] = [
  {
    key: 'part',
    header: 'Part',
    cell: (row) => (
      <span className="font-semibold text-foreground">{partName(row.skill, row.part)}</span>
    ),
  },
  {
    key: 'questions',
    header: 'Câu đang dùng',
    numeric: true,
    cell: (row) => formatNumber(row.questions),
  },
  {
    key: 'with',
    header: 'Đã có giải thích',
    numeric: true,
    cell: (row) => formatNumber(row.withExplanation),
  },
  {
    key: 'coverage',
    header: 'Độ phủ',
    cell: (row) => <PercentBar value={row.coverage} tone="bg-primary" />,
  },
  {
    key: 'generated',
    header: 'Sinh mới trong kỳ',
    numeric: true,
    cell: (row) => formatNumber(row.generatedInRange),
  },
];

interface AiContentTabProps {
  arg: Required<GetOverviewApiArg>;
}

/**
 * Tab Nội dung AI: giải thích đáp án phủ được bao nhiêu câu; AI chấm Speaking/Writing ổn định và
 * lệch bao nhiêu so với giáo viên. Lượt gọi, token, chi phí ở trang Thống kê AI
 */
export function AiContentTab({ arg }: AiContentTabProps) {
  const report = useGetAiContentReportQuery(arg);
  const [table, setTable] = useState<AiContentTable>('grading');
  const [exportReport, { isLoading: exporting }] = useExportAiContentMutation();
  const feedback = useExportFeedback('báo cáo nội dung AI');

  const stats = report.data?.data;

  const handleExport = (format: ExportFormat) =>
    void feedback.run(format, () => exportReport({ ...arg, format, table }).unwrap());

  if (report.isLoading) {
    return (
      <div className="space-y-6">
        <KpiSkeleton />
        <div aria-hidden className="h-80 animate-pulse rounded-3xl bg-border/60" />
      </div>
    );
  }
  if (!stats) {
    return (
      <section className="surface-card">
        <ErrorState
          message={report.error ? toApiError(report.error).message : 'Không tải được số liệu'}
          onRetry={() => void report.refetch()}
        />
      </section>
    );
  }

  const { explanation, grading } = stats.summary;
  const hasPairs = grading.blindPairs > 0;

  return (
    <div
      aria-busy={report.isFetching}
      className={cn('space-y-6 transition-opacity', report.isFetching && 'opacity-60')}
    >
      {feedback.flash && <SuccessBanner message={feedback.flash} onClose={feedback.dismissFlash} />}
      {feedback.error && <FormAlert message={feedback.error} onClose={feedback.dismissError} />}

      <p className="flex items-start gap-2 rounded-2xl border border-border bg-surface-low px-4 py-3 text-sm text-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          Báo cáo đo chất lượng nội dung AI tạo ra. Lượt gọi, token và hạn mức xem ở trang{' '}
          <Link to="/admin/ai-usage" className="font-semibold text-primary hover:text-brand">
            Thống kê AI
          </Link>
          .
        </span>
      </p>

      <div className={KPI_GRID}>
        <KpiTile
          label="Độ phủ giải thích AI"
          value={formatPct(explanation.coverage)}
          hint={`${formatNumber(explanation.withExplanation)} / ${formatNumber(explanation.questions)} câu trắc nghiệm · ${formatNumber(explanation.generatedInRange)} sinh mới trong kỳ`}
          icon={BookOpenText}
        />
        <KpiTile
          label="Câu Speaking/Writing AI chấm"
          value={formatNumber(grading.assessed)}
          hint={`${formatNumber(grading.done)} xong · ${formatNumber(grading.pending)} đang chờ`}
          icon={Sparkles}
          tone="bg-skill-speaking-soft text-skill-speaking-ink"
        />
        <KpiTile
          label="Tỉ lệ AI chấm lỗi"
          value={formatPct(grading.failureRate)}
          hint={`${formatNumber(grading.failed)} câu lỗi sau khi đã thử lại`}
          icon={CircleAlert}
          tone="bg-danger-soft text-on-danger-soft"
        />
        <KpiTile
          label="Chấm lại / phúc khảo"
          value={`${formatNumber(grading.regrades)} / ${formatNumber(grading.reviewRequests)}`}
          hint="Học viên bấm chấm lại / gửi giáo viên phúc khảo"
          icon={RefreshCcw}
          tone="bg-warning-soft text-on-warning-soft"
        />
        <KpiTile
          label="Giáo viên chấm đè"
          value={formatNumber(grading.teacherGraded)}
          hint={`${formatNumber(grading.blindPairs)} câu chấm đối chiếu (chưa thấy điểm AI)`}
          icon={UserCheck}
          tone="bg-success-soft text-success"
        />
        <KpiTile
          label="Độ lệch AI so với giáo viên"
          value={formatPct(grading.maePercent)}
          hint={
            hasPairs
              ? `% thang · có dấu ${formatSignedPct(grading.biasPercent)} (dương: AI chấm cao hơn)`
              : 'Chưa có câu chấm đối chiếu trong kỳ'
          }
          icon={Scale}
          tone="bg-accent text-brand-deep"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ReportCard
          title="Kết quả AI chấm theo Part"
          description="Số câu Speaking/Writing AI nhận chấm trong kỳ"
        >
          {stats.gradingByPart.length === 0 ? (
            <ChartEmpty
              icon={BarChart3}
              title="Chưa có bài Speaking/Writing trong kỳ"
              description="Học viên nộp bài Speaking/Writing thì AI chấm và số liệu hiện ở đây."
            />
          ) : (
            <GradingStatusChart rows={stats.gradingByPart} />
          )}
        </ReportCard>

        <ReportCard
          title="Điểm AI so với giáo viên"
          description="Điểm TB (% thang) trên cùng các câu giáo viên chấm đối chiếu"
        >
          {!hasPairs ? (
            <ChartEmpty
              icon={Scale}
              title="Chưa có câu chấm đối chiếu"
              description="Giáo viên chấm đối chiếu ở trang Chấm bài (chấm khi chưa thấy điểm AI) để đo độ lệch."
            />
          ) : (
            <AgreementChart rows={stats.gradingByPart} />
          )}
        </ReportCard>
      </div>

      <ReportCard
        title="Chi tiết theo Part"
        description={
          table === 'grading'
            ? 'Độ lệch, tỉ lệ lệch ≤ 1 điểm tính trên cặp chấm đối chiếu; % là phần trăm thang điểm của Part'
            : 'Giải thích AI của câu trắc nghiệm đang dùng, dùng chung cho mọi học viên'
        }
        actions={
          <ExportMenu
            label="Xuất báo cáo"
            note="Excel: tóm tắt và cả hai bảng. CSV: bảng đang xem."
            exporting={exporting}
            onExport={handleExport}
          />
        }
        bodyClassName="px-0 pb-0 sm:px-0"
      >
        <div className="border-b border-border px-5 pb-4 sm:px-6">
          <SegmentedControl
            label="Bảng"
            value={table}
            onChange={(value) => value && setTable(value)}
            options={[
              { value: 'grading', label: 'Chấm Speaking/Writing' },
              { value: 'explanations', label: 'Giải thích đáp án' },
            ]}
            className="grid grid-cols-1 sm:flex sm:w-md"
          />
        </div>
        {table === 'grading' ? (
          stats.gradingByPart.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground sm:px-6">
              Chưa có câu Speaking/Writing nào được AI chấm trong kỳ này.
            </p>
          ) : (
            <DataTable
              caption="Kết quả AI chấm Speaking/Writing theo Part"
              columns={GRADING_COLUMNS}
              rows={stats.gradingByPart}
              rowKey={(row) => `${row.skill}-${row.part}`}
              minWidth="min-w-300"
            />
          )
        ) : stats.explanationsByPart.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground sm:px-6">
            Ngân hàng chưa có câu trắc nghiệm đang dùng.
          </p>
        ) : (
          <DataTable
            caption="Độ phủ giải thích AI theo Part"
            columns={EXPLANATION_COLUMNS}
            rows={stats.explanationsByPart}
            rowKey={(row) => `${row.skill}-${row.part}`}
            minWidth="min-w-160"
          />
        )}
      </ReportCard>
    </div>
  );
}

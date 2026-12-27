import { useState } from 'react';
import { Link } from 'react-router';
import { Download, EyeOff, Loader2, Scale } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toApiError } from '@/api/errors';
import {
  useGetAssessmentAgreementQuery,
  type AgreementPair,
  type AgreementRow,
  type AgreementStats,
} from '@/api/generated';
import { FormAlert } from '@/components/form/FormAlert';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { saveBlob } from '@/lib/download';
import { SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { cn } from '@/lib/utils';
import { GRADING_PATH, gradingDetailPath, questionLabel, type GradingScope } from '../grading-meta';
import { useNextCalibration } from '../use-next-calibration';
import { t, useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

type Sample = 'BLIND' | 'ALL';

/** Màu 2 chuỗi (đã kiểm tra tương phản và mù màu): AI xanh, giáo viên tím như ở màn chấm */
const AI_COLOR = 'var(--chart-ai)';
const TEACHER_COLOR = 'var(--chart-teacher)';
const TOP_PAIRS = 10;

const percent = (value: number) => `${value.toLocaleString(currentLocale())}%`;
const rowLabel = (row: AgreementRow) =>
  row.skill === null
    ? t('Tất cả')
    : `${row.skill === 'SPEAKING' ? 'Speaking' : 'Writing'}${row.part === null ? '' : ` Part ${row.part}`}`;

/** Độ lệch có dấu thành câu dễ hiểu */
function biasText(bias: number): string {
  if (bias === 0) return t('Không lệch về phía nào');
  return t('AI chấm {{value}} hơn {{bias}} thang', {
    value: bias > 0 ? t('cao') : t('thấp'),
    bias: percent(Math.abs(bias)),
  });
}

/**
 * Độ lệch AI chấm so với giáo viên (SPRINT-90): mặc định chỉ tính câu chấm đối chiếu (giáo viên
 * chưa thấy điểm AI) để mẫu không bị lệch; số liệu theo kỹ năng, Part, xuất CSV đưa vào báo cáo
 */
export function AgreementPage() {
  const { t } = useTranslation();
  const [sample, setSample] = useState<Sample>('BLIND');
  const [scope, setScope] = useState<GradingScope>('ALL');
  const { data, error, isLoading, isFetching, refetch } = useGetAssessmentAgreementQuery(
    { sample, scope },
    { refetchOnMountOrArgChange: true },
  );
  const next = useNextCalibration();
  const stats = data?.data;

  return (
    <div className="space-y-6">
      <title>{t('Độ lệch AI chấm – Smart English Exam')}</title>
      <PageHeader
        backTo={{ label: t('Chấm lại bài'), to: GRADING_PATH }}
        title={t('Độ lệch AI chấm')}
        description={t(
          'So điểm AI với điểm giáo viên trên cùng câu Speaking/Writing. Chấm đối chiếu (không thấy điểm AI) cho số liệu khách quan nhất.',
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!stats || stats.overall.count === 0}
              onClick={() => stats && exportCsv(stats, sample)}
              className="h-11 rounded-xl px-4"
            >
              <Download />
              {t('Xuất CSV')}
            </Button>
            <Button
              type="button"
              onClick={() => void next.start({ scope })}
              disabled={next.loading}
              className="h-11 rounded-xl px-4"
            >
              {next.loading ? <Loader2 className="animate-spin" /> : <EyeOff />}
              {t('Chấm đối chiếu')}
            </Button>
          </div>
        }
      />

      {next.message && <FormAlert message={next.message} onClose={next.clearMessage} />}

      <section
        aria-label={t('Bộ lọc')}
        className="flex flex-col gap-3 surface-card p-4 sm:flex-row sm:flex-wrap sm:p-5"
      >
        <SegmentedControl<Sample>
          label={t('Mẫu tính')}
          value={sample}
          onChange={(value) => setSample(value ?? 'BLIND')}
          options={[
            { value: 'BLIND', label: t('Chấm đối chiếu') },
            { value: 'ALL', label: t('Mọi câu giáo viên đã chấm') },
          ]}
          className="grid grid-cols-1 sm:flex"
        />
        <SegmentedControl<GradingScope>
          label={t('Phạm vi đề')}
          value={scope}
          onChange={(value) => setScope(value ?? 'ALL')}
          options={[
            { value: 'ALL', label: t('Mọi đề') },
            { value: 'MINE', label: t('Đề của tôi') },
          ]}
          className="grid grid-cols-2 sm:flex"
        />
      </section>
      {sample === 'ALL' && (
        <p className="text-sm text-muted-foreground">
          {t(
            'Gồm cả câu chấm lại vì AI lỗi hoặc học viên khiếu nại (giáo viên đã thấy điểm AI): mẫu thiên về câu AI chấm sai, chỉ nên dùng để tham khảo.',
          )}
        </p>
      )}

      {isLoading ? (
        <div aria-hidden className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((key) => (
            <div key={key} className="h-28 animate-pulse rounded-3xl bg-card" />
          ))}
        </div>
      ) : error && !data ? (
        <div className="surface-card">
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        </div>
      ) : !stats || stats.overall.count === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={Scale}
            title={t('Chưa có câu nào để so')}
            description={
              sample === 'BLIND'
                ? t(
                    'Bấm "Chấm đối chiếu" để chấm các câu AI đã chấm mà không xem điểm AI. Nên chấm 20–30 câu để số liệu đủ tin cậy.',
                  )
                : t('Chưa có câu nào vừa có điểm AI vừa có điểm giáo viên.')
            }
          />
        </div>
      ) : (
        <div className={cn('space-y-6', isFetching && 'opacity-70')} aria-busy={isFetching}>
          <Overview row={stats.overall} />
          <PartChart rows={stats.byPart} />
          <AgreementTable stats={stats} />
          <PairList pairs={stats.pairs.slice(0, TOP_PAIRS)} total={stats.pairs.length} />
        </div>
      )}
    </div>
  );
}

function Overview({ row }: { row: AgreementRow }) {
  const { t } = useTranslation();
  const tiles = [
    {
      label: t('Số câu so sánh'),
      value: row.count.toLocaleString(currentLocale()),
      hint: t('có cả điểm AI và GV'),
    },
    {
      label: t('Lệch tuyệt đối TB'),
      value: percent(row.maePercent),
      hint: t('{{mae}} điểm mỗi câu', { mae: row.mae.toLocaleString(currentLocale()) }),
    },
    {
      label: t('Độ lệch có dấu'),
      value: percent(row.biasPercent),
      hint: biasText(row.biasPercent),
    },
    { label: t('Khớp tuyệt đối'), value: percent(row.exactRate), hint: t('AI cho đúng điểm GV') },
    { label: t('Lệch ≤ 1 điểm'), value: percent(row.withinOneRate), hint: t('chấp nhận được') },
  ];
  return (
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {tiles.map((tile) => (
        <div key={tile.label} className="surface-card p-5">
          <dt className="text-sm text-muted-foreground">{tile.label}</dt>
          <dd className="mt-1 text-3xl font-bold text-foreground tabular-nums">{tile.value}</dd>
          <dd className="mt-1 text-xs text-subtle">{tile.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Điểm trung bình AI và giáo viên theo Part (% thang): hai cột cạnh nhau, cùng một trục */
function PartChart({ rows }: { rows: AgreementRow[] }) {
  const { t } = useTranslation();
  const chartRows = rows.map((row) => ({
    name: rowLabel(row).replace('Speaking', 'S').replace('Writing', 'W').replace(' Part ', ''),
    label: rowLabel(row),
    count: row.count,
    ai: row.aiMeanPercent,
    teacher: row.teacherMeanPercent,
  }));
  return (
    <section aria-label={t('Điểm trung bình theo Part')} className="surface-card p-5">
      <h2 className="font-bold text-foreground">{t('Điểm trung bình theo Part (% thang)')}</h2>
      <p className="text-sm text-muted-foreground">
        {t(
          'Hai cột càng sát nhau thì AI chấm càng gần giáo viên. Số liệu chi tiết ở bảng bên dưới.',
        )}
      </p>
      <div className="mt-4 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartRows} barGap={2} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
            <XAxis
              dataKey="name"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--subtle)', fontSize: 12 }}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => `${value}%`}
              tick={{ fill: 'var(--subtle)', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: 'var(--accent)', fillOpacity: 0.5 }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as (typeof chartRows)[number] | undefined;
                if (!active || !row) return null;
                return (
                  <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-lg shadow-navy/10">
                    <p className="font-semibold text-foreground">
                      {t('{{label}} · {{total}} câu', { label: row.label, total: row.count })}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-foreground">
                      <span className="size-2.5 rounded-sm" style={{ background: AI_COLOR }} />
                      AI: <span className="font-semibold tabular-nums">{percent(row.ai)}</span>
                    </p>
                    <p className="flex items-center gap-1.5 text-foreground">
                      <span className="size-2.5 rounded-sm" style={{ background: TEACHER_COLOR }} />
                      {t('Giáo viên:')}{' '}
                      <span className="font-semibold tabular-nums">{percent(row.teacher)}</span>
                    </p>
                  </div>
                );
              }}
            />
            <Legend
              verticalAlign="top"
              align="right"
              iconType="square"
              iconSize={10}
              wrapperStyle={{ fontSize: 12, color: 'var(--muted-foreground)', paddingBottom: 8 }}
            />
            <Bar dataKey="ai" name="AI" fill={AI_COLOR} radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar
              dataKey="teacher"
              name={t('Giáo viên')}
              fill={TEACHER_COLOR}
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function AgreementTable({ stats }: { stats: AgreementStats }) {
  const { t } = useTranslation();
  const rows = [...stats.bySkill, ...stats.byPart].sort(
    (a, b) =>
      (a.skill === 'SPEAKING' ? 0 : 1) - (b.skill === 'SPEAKING' ? 0 : 1) ||
      (a.part ?? 0) - (b.part ?? 0),
  );
  const cell = 'px-4 py-2.5 text-right tabular-nums';
  return (
    <section aria-label={t('Bảng độ lệch theo Part')} className="overflow-hidden surface-card">
      <h2 className="border-b border-border px-5 py-4 font-bold text-foreground">
        {t('Độ lệch theo kỹ năng và Part')}
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-160 text-sm">
          <thead className="bg-surface-low text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 text-left font-semibold">{t('Nhóm')}</th>
              <th className={cn(cell, 'font-semibold')}>{t('Số câu')}</th>
              <th className={cn(cell, 'font-semibold')}>{t('Lệch TB (điểm)')}</th>
              <th className={cn(cell, 'font-semibold')}>{t('Lệch TB (% thang)')}</th>
              <th className={cn(cell, 'font-semibold')}>{t('Có dấu (AI − GV)')}</th>
              <th className={cn(cell, 'font-semibold')}>{t('Khớp')}</th>
              <th className={cn(cell, 'font-semibold')}>{t('Lệch ≤ 1')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {[...rows, stats.overall].map((row) => (
              <tr
                key={`${row.skill}-${row.part}`}
                className={cn(row.part === null && 'bg-surface-low font-semibold')}
              >
                <td className="px-4 py-2.5 text-foreground">{rowLabel(row)}</td>
                <td className={cell}>{row.count}</td>
                <td className={cell}>{row.mae.toLocaleString(currentLocale())}</td>
                <td className={cell}>{percent(row.maePercent)}</td>
                <td className={cell}>
                  {row.biasPercent > 0 ? '+' : ''}
                  {percent(row.biasPercent)}
                </td>
                <td className={cell}>{percent(row.exactRate)}</td>
                <td className={cell}>{percent(row.withinOneRate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PairList({ pairs, total }: { pairs: AgreementPair[]; total: number }) {
  const { t } = useTranslation();
  return (
    <section aria-label={t('Câu lệch nhiều nhất')} className="overflow-hidden surface-card">
      <div className="border-b border-border px-5 py-4">
        <h2 className="font-bold text-foreground">{t('Câu lệch nhiều nhất')}</h2>
        <p className="text-sm text-muted-foreground">
          {t(
            '{{pairsCount}} / {{total}} câu, lệch nhiều nhất trước. Xem lại để chỉnh rubric, prompt AI; đủ danh sách trong tệp CSV.',
            { pairsCount: pairs.length, total },
          )}
        </p>
      </div>
      <ul className="divide-y divide-border">
        {pairs.map((pair) => (
          <li key={pair.answerId}>
            <Link
              to={gradingDetailPath(pair.answerId)}
              className="flex flex-col gap-1 px-5 py-3 hover:bg-accent/40 sm:flex-row sm:items-center sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">{pair.examTitle}</p>
                <p className="text-xs text-muted-foreground">
                  {questionLabel(pair.skill, pair.part, pair.questionNumber)}
                  {pair.reviewerName && ` · ${pair.reviewerName}`}
                  {pair.blindReview && ` ${t('· chấm đối chiếu')}`}
                </p>
              </div>
              <p className="text-sm tabular-nums">
                <span style={{ color: AI_COLOR }} className="font-semibold">
                  AI {pair.aiScore}
                </span>
                {' · '}
                <span style={{ color: TEACHER_COLOR }} className="font-semibold">
                  GV {pair.teacherScore}
                </span>
                <span className="text-muted-foreground"> / {pair.maxScore}</span>
                <span
                  className={cn(
                    'ml-2 rounded-full px-2 py-0.5 text-xs font-semibold',
                    pair.diff === 0
                      ? 'bg-success-soft text-success'
                      : 'bg-background text-foreground',
                  )}
                >
                  {pair.diff === 0 ? t('khớp') : `${pair.diff > 0 ? '+' : ''}${pair.diff}`}
                </span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Excel nhận UTF-8 (tiếng Việt) khi tệp CSV bắt đầu bằng BOM */
const BOM = String.fromCharCode(0xfeff);

/** CSV cho báo cáo: bảng tổng hợp theo Part rồi toàn bộ cặp điểm (Excel mở được tiếng Việt nhờ BOM) */
function exportCsv(stats: AgreementStats, sample: Sample) {
  const escape = (value: string | number | boolean | null) => {
    const text = value === null ? '' : String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const line = (values: (string | number | boolean | null)[]) => values.map(escape).join(',');
  const summary = [...stats.bySkill, ...stats.byPart, stats.overall];
  const lines = [
    line([
      t('Mẫu: {{value}}', {
        value: sample === 'BLIND' ? t('chấm đối chiếu') : t('mọi câu giáo viên đã chấm'),
      }),
    ]),
    line([
      t('Nhóm'),
      t('Số câu'),
      t('MAE (điểm)'),
      'MAE (%)',
      t('Lệch có dấu (%)'),
      t('Khớp (%)'),
      t('Lệch ≤1 (%)'),
      'AI TB (%)',
      'GV TB (%)',
    ]),
    ...summary.map((row) =>
      line([
        rowLabel(row),
        row.count,
        row.mae,
        row.maePercent,
        row.biasPercent,
        row.exactRate,
        row.withinOneRate,
        row.aiMeanPercent,
        row.teacherMeanPercent,
      ]),
    ),
    '',
    line([
      t('Đề'),
      t('Kỹ năng'),
      'Part',
      t('Câu'),
      'AI',
      'GV',
      t('Thang'),
      'AI − GV',
      t('Chấm đối chiếu'),
      t('Giáo viên'),
      t('Thời điểm'),
    ]),
    ...stats.pairs.map((pair) =>
      line([
        pair.examTitle,
        pair.skill,
        pair.part,
        pair.questionNumber,
        pair.aiScore,
        pair.teacherScore,
        pair.maxScore,
        pair.diff,
        pair.blindReview,
        pair.reviewerName,
        pair.reviewedAt,
      ]),
    ),
  ];
  saveBlob(
    new Blob([BOM + lines.join('\n')], { type: 'text/csv;charset=utf-8' }),
    `do-lech-ai-cham-${new Date().toISOString().slice(0, 10)}.csv`,
  );
}

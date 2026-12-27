import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AiUsagePoint, DashboardGranularity } from '@/api/generated';
import {
  bucketLabel,
  formatBucket,
  formatNumber,
  GRANULARITIES,
} from '@/features/admin/dashboard-meta';
import { SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { cn } from '@/lib/utils';
import { CHART_FEATURES } from '../ai-meta';
import { useTranslation } from '@/i18n';

interface AiUsageChartCardProps {
  points: AiUsagePoint[];
  by: DashboardGranularity;
  onByChange: (by: DashboardGranularity) => void;
  fetching: boolean;
  className?: string;
}

/** Lượt gọi AI theo ngày/tuần, cột chồng theo tính năng */
export function AiUsageChartCard({
  points,
  by,
  onByChange,
  fetching,
  className,
}: AiUsageChartCardProps) {
  const { t } = useTranslation();
  const total = points.reduce(
    (sum, point) => sum + CHART_FEATURES.reduce((acc, { key }) => acc + point[key], 0),
    0,
  );

  return (
    <section
      aria-labelledby="ai-chart-title"
      className={cn('flex flex-col surface-card p-5 sm:p-6', className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="ai-chart-title" className="text-lg font-bold text-foreground">
            {t('Lượt gọi theo {{value}}', { value: by === 'day' ? t('ngày') : t('tuần') })}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {t('Tách theo tính năng · tổng {{total}} lượt trong kỳ', {
              total: formatNumber(total),
            })}
          </p>
        </div>
        <SegmentedControl
          label={t('Gom theo')}
          value={by}
          onChange={(value) => value && onByChange(value)}
          options={GRANULARITIES.map(({ value, label }) => ({ value, label: t(label) }))}
          className="flex w-32"
        />
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {CHART_FEATURES.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm" style={{ background: color }} />
            {t(label)}
          </li>
        ))}
      </ul>

      {total === 0 ? (
        <div className="mt-4 flex h-64 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-6 text-center sm:h-72">
          <BarChart3 className="size-8 text-subtle" />
          <p className="font-semibold text-foreground">{t('Chưa có lượt gọi AI trong kỳ này')}</p>
          <p className="text-sm text-muted-foreground">
            {t(
              'Học viên dùng giải thích đáp án, phân tích năng lực, trợ giảng hoặc nộp bài Speaking/Writing thì số liệu sẽ hiện ở đây.',
            )}
          </p>
        </div>
      ) : (
        <div className={cn('transition-opacity', fetching && 'opacity-60')}>
          <div
            role="img"
            aria-label={t('Biểu đồ lượt gọi AI qua {{pointsCount}} mốc, tổng {{total}} lượt', {
              pointsCount: points.length,
              total,
            })}
            className="mt-4 h-64 sm:h-72"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="bucket"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--subtle)', fontSize: 12 }}
                  tickMargin={10}
                  minTickGap={20}
                  tickFormatter={formatBucket}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--subtle)', fontSize: 12 }}
                  tickFormatter={(value: number) => formatNumber(value)}
                  width={44}
                />
                <Tooltip
                  cursor={{ fill: 'var(--chart-primary)', fillOpacity: 0.06 }}
                  content={({ active, payload }) => (
                    <UsageTooltip
                      active={active}
                      point={payload?.[0]?.payload as AiUsagePoint | undefined}
                      by={by}
                    />
                  )}
                />
                {CHART_FEATURES.map(({ key, color }, index) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    stackId="calls"
                    fill={color}
                    maxBarSize={28}
                    // Bo góc trên của đoạn trên cùng
                    radius={index === CHART_FEATURES.length - 1 ? [4, 4, 0, 0] : 0}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Bảng dữ liệu cho trình đọc màn hình (biểu đồ chỉ là hình) */}
          <div className="sr-only">
            <table>
              <caption>{t('Lượt gọi AI theo từng mốc')}</caption>
              <thead>
                <tr>
                  <th>{by === 'day' ? t('Ngày') : t('Tuần')}</th>
                  {CHART_FEATURES.map(({ key, label }) => (
                    <th key={key}>{t(label)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {points.map((point) => (
                  <tr key={point.bucket}>
                    <td>{bucketLabel(point.bucket, by)}</td>
                    {CHART_FEATURES.map(({ key }) => (
                      <td key={key}>{point[key]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function UsageTooltip({
  active,
  point,
  by,
}: {
  active?: boolean;
  point?: AiUsagePoint;
  by: DashboardGranularity;
}) {
  const { t } = useTranslation();
  if (!active || !point) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-lg shadow-navy/10">
      <p className="text-muted-foreground">{bucketLabel(point.bucket, by)}</p>
      {CHART_FEATURES.map(({ key, label, color }) => (
        <p key={key} className="mt-1 flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-sm" style={{ background: color }} />
          {t(label)}:{' '}
          <span className="font-bold text-foreground tabular-nums">{formatNumber(point[key])}</span>
        </p>
      ))}
    </div>
  );
}

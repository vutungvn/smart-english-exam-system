import type { ReactElement, ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AiGradingPart,
  DashboardGranularity,
  ExamUsageBrief,
  PartUsage,
  Skill,
  StudentActivityPoint,
} from '@/api/generated';
import { bucketLabel, formatBucket, formatNumber } from '@/features/admin/dashboard-meta';
import { formatPct, partName, partShort } from '../report-meta';
import { msg, useTranslation } from '@/i18n';

const AXIS_TICK = { fill: 'var(--subtle)', fontSize: 12 };
const GRID = <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />;

const SKILL_COLORS: Record<Skill, string> = {
  LISTENING: 'var(--skill-listening)',
  READING: 'var(--skill-reading)',
  SPEAKING: 'var(--skill-speaking)',
  WRITING: 'var(--skill-writing)',
};

/** Khung tooltip chung: tiêu đề và các dòng "màu · nhãn: số" */
function TooltipBox({
  title,
  items,
}: {
  title: string;
  items: { color: string; label: string; value: string }[];
}) {
  return (
    <div className="max-w-64 rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-lg shadow-navy/10">
      <p className="text-muted-foreground">{title}</p>
      {items.map((item) => (
        <p key={item.label} className="mt-1 flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-sm"
            style={{ background: item.color }}
          />
          {item.label}: <span className="font-bold text-foreground tabular-nums">{item.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Vùng vẽ có nhãn cho trình đọc màn hình và bảng dữ liệu ẩn (biểu đồ chỉ là hình) */
function ChartFrame({
  label,
  height = 'h-64 sm:h-72',
  table,
  children,
}: {
  label: string;
  height?: string;
  table: ReactNode;
  /** Một biểu đồ Recharts (ResponsiveContainer chỉ nhận một phần tử con) */
  children: ReactElement;
}) {
  return (
    <>
      <div role="img" aria-label={label} className={height}>
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
      <div className="sr-only">{table}</div>
    </>
  );
}

function LegendList({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(({ label, color }) => (
        <li key={label} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm" style={{ background: color }} />
          {label}
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- Hoạt động học viên

const ACTIVITY_SERIES = [
  { key: 'attempts', label: msg('Lượt nộp bài'), color: 'var(--chart-primary)' },
  { key: 'activeStudents', label: msg('Học viên nộp bài'), color: 'var(--skill-speaking)' },
] as const;

/** Cột: lượt nộp bài; đường: số học viên nộp bài trong từng mốc */
export function ActivityTrendChart({
  points,
  by,
}: {
  points: StudentActivityPoint[];
  by: DashboardGranularity;
}) {
  const { t } = useTranslation();
  const total = points.reduce((sum, point) => sum + point.attempts, 0);
  return (
    <>
      <LegendList items={ACTIVITY_SERIES.map((item) => ({ ...item, label: t(item.label) }))} />
      <ChartFrame
        label={t(
          'Biểu đồ lượt nộp bài theo {{value}} qua {{pointsCount}} mốc, tổng {{total}} lượt',
          { value: by === 'day' ? t('ngày') : t('tuần'), pointsCount: points.length, total },
        )}
        table={
          <table>
            <caption>{t('Lượt nộp bài và số học viên nộp bài theo từng mốc')}</caption>
            <thead>
              <tr>
                <th>{by === 'day' ? t('Ngày') : t('Tuần')}</th>
                <th>{t('Lượt nộp bài')}</th>
                <th>{t('Học viên nộp bài')}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.bucket}>
                  <td>{bucketLabel(point.bucket, by)}</td>
                  <td>{point.attempts}</td>
                  <td>{point.activeStudents}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <ComposedChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
          {GRID}
          <XAxis
            dataKey="bucket"
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
            tickMargin={10}
            minTickGap={20}
            tickFormatter={formatBucket}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
            width={40}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          <Tooltip
            cursor={{ fill: 'var(--chart-primary)', fillOpacity: 0.06 }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as StudentActivityPoint | undefined;
              if (!active || !point) return null;
              return (
                <TooltipBox
                  title={bucketLabel(point.bucket, by)}
                  items={ACTIVITY_SERIES.map(({ key, label, color }) => ({
                    color,
                    label: t(label),
                    value: formatNumber(point[key]),
                  }))}
                />
              );
            }}
          />
          <Bar
            dataKey="attempts"
            fill="var(--chart-primary)"
            fillOpacity={0.85}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
          <Line
            dataKey="activeStudents"
            type="monotone"
            stroke="var(--skill-speaking)"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartFrame>
    </>
  );
}

// ---------------------------------------------------------------- Sử dụng nội dung

/** Rút gọn tên đề trên trục cho màn hẹp; tên đầy đủ ở tooltip */
function shortTitle(title: string, max = 22): string {
  return title.length > max ? `${title.slice(0, max - 1)}…` : title;
}

/** Thanh ngang: lượt bắt đầu (nhạt) và lượt nộp (đậm) của 10 đề nhiều lượt nhất */
export function TopExamsChart({ exams }: { exams: ExamUsageBrief[] }) {
  const { t } = useTranslation();
  const series = [
    { key: 'started', label: t('Lượt bắt đầu'), color: 'var(--navy-muted)' },
    { key: 'submitted', label: t('Lượt nộp'), color: 'var(--chart-primary)' },
  ] as const;
  return (
    <>
      <LegendList items={[...series]} />
      <ChartFrame
        label={t('Biểu đồ {{examsCount}} đề có nhiều lượt nộp nhất', { examsCount: exams.length })}
        height={exams.length > 5 ? 'h-96' : 'h-64'}
        table={
          <table>
            <caption>{t('Đề có nhiều lượt nộp nhất')}</caption>
            <thead>
              <tr>
                <th>{t('Đề')}</th>
                <th>{t('Lượt bắt đầu')}</th>
                <th>{t('Lượt nộp')}</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((exam) => (
                <tr key={exam.examId}>
                  <td>{exam.title}</td>
                  <td>{exam.started}</td>
                  <td>{exam.submitted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <BarChart
          data={exams}
          layout="vertical"
          margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
          barGap={2}
        >
          <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="4 4" />
          <XAxis
            type="number"
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
          />
          <YAxis
            type="category"
            dataKey="title"
            width={150}
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
            tickFormatter={(title: string) => shortTitle(title)}
          />
          <Tooltip
            cursor={{ fill: 'var(--chart-primary)', fillOpacity: 0.06 }}
            content={({ active, payload }) => {
              const exam = payload?.[0]?.payload as ExamUsageBrief | undefined;
              if (!active || !exam) return null;
              return (
                <TooltipBox
                  title={exam.title}
                  items={series.map(({ key, label, color }) => ({
                    color,
                    label,
                    value: formatNumber(exam[key]),
                  }))}
                />
              );
            }}
          />
          {series.map(({ key, color }) => (
            <Bar
              key={key}
              dataKey={key}
              fill={color}
              radius={[0, 4, 4, 0]}
              maxBarSize={14}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartFrame>
    </>
  );
}

/** Tỉ lệ đúng (LR) hoặc điểm TB % thang (SW) theo từng Part, màu theo kỹ năng */
export function PartScoreChart({ rows }: { rows: PartUsage[] }) {
  const { t } = useTranslation();
  const data = rows.map((row) => ({ ...row, label: partShort(row.skill, row.part) }));
  return (
    <>
      <LegendList
        items={(['LISTENING', 'READING', 'SPEAKING', 'WRITING'] as const)
          .filter((skill) => rows.some((row) => row.skill === skill))
          .map((skill) => ({
            label: skill.charAt(0) + skill.slice(1).toLowerCase(),
            color: SKILL_COLORS[skill],
          }))}
      />
      <ChartFrame
        label={t('Biểu đồ tỉ lệ đúng theo {{rowsCount}} Part', { rowsCount: rows.length })}
        table={
          <table>
            <caption>{t('Tỉ lệ đúng hoặc điểm trung bình theo Part')}</caption>
            <thead>
              <tr>
                <th>Part</th>
                <th>{t('Lượt trả lời')}</th>
                <th>{t('Tỉ lệ đúng / điểm TB')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.skill}-${row.part}`}>
                  <td>{partName(row.skill, row.part)}</td>
                  <td>{row.answered}</td>
                  <td>{formatPct(row.scorePercent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <BarChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
          {GRID}
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} />
          <YAxis
            domain={[0, 100]}
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
            width={40}
            tickFormatter={(value: number) => `${value}%`}
          />
          <Tooltip
            cursor={{ fill: 'var(--chart-primary)', fillOpacity: 0.06 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as PartUsage | undefined;
              if (!active || !row) return null;
              const open = row.skill === 'SPEAKING' || row.skill === 'WRITING';
              return (
                <TooltipBox
                  title={partName(row.skill, row.part)}
                  items={[
                    {
                      color: SKILL_COLORS[row.skill],
                      label: open ? t('Điểm TB (% thang)') : t('Tỉ lệ đúng'),
                      value: formatPct(row.scorePercent),
                    },
                    {
                      color: 'transparent',
                      label: t('Lượt trả lời'),
                      value: formatNumber(row.answered),
                    },
                  ]}
                />
              );
            }}
          />
          <Bar
            dataKey="scorePercent"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          >
            {data.map((row) => (
              <Cell key={row.label} fill={SKILL_COLORS[row.skill]} />
            ))}
          </Bar>
        </BarChart>
      </ChartFrame>
    </>
  );
}

// ---------------------------------------------------------------- Nội dung AI

const GRADING_SERIES = [
  { key: 'done', label: msg('Chấm xong'), color: 'var(--chart-success)' },
  { key: 'pending', label: msg('Đang chờ'), color: 'var(--skill-writing)' },
  { key: 'failed', label: msg('Chấm lỗi'), color: 'var(--destructive)' },
] as const;

/** Cột chồng theo Part: số câu AI chấm xong, đang chờ, lỗi */
export function GradingStatusChart({ rows }: { rows: AiGradingPart[] }) {
  const { t } = useTranslation();
  const data = rows.map((row) => ({ ...row, label: partShort(row.skill, row.part) }));
  return (
    <>
      <LegendList items={GRADING_SERIES.map((item) => ({ ...item, label: t(item.label) }))} />
      <ChartFrame
        label={t('Biểu đồ kết quả AI chấm theo {{rowsCount}} Part', { rowsCount: rows.length })}
        table={
          <table>
            <caption>{t('Kết quả AI chấm theo Part')}</caption>
            <thead>
              <tr>
                <th>Part</th>
                {GRADING_SERIES.map(({ key, label }) => (
                  <th key={key}>{t(label)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.skill}-${row.part}`}>
                  <td>{partName(row.skill, row.part)}</td>
                  {GRADING_SERIES.map(({ key }) => (
                    <td key={key}>{row[key]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <BarChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
          {GRID}
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
            width={40}
          />
          <Tooltip
            cursor={{ fill: 'var(--chart-primary)', fillOpacity: 0.06 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as AiGradingPart | undefined;
              if (!active || !row) return null;
              return (
                <TooltipBox
                  title={partName(row.skill, row.part)}
                  items={GRADING_SERIES.map(({ key, label, color }) => ({
                    color,
                    label: t(label),
                    value: formatNumber(row[key]),
                  }))}
                />
              );
            }}
          />
          {GRADING_SERIES.map(({ key, color }, index) => (
            <Bar
              key={key}
              dataKey={key}
              stackId="status"
              fill={color}
              maxBarSize={36}
              radius={index === GRADING_SERIES.length - 1 ? [4, 4, 0, 0] : 0}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartFrame>
    </>
  );
}

const AGREEMENT_SERIES = [
  { key: 'pairAiMeanPercent', label: msg('AI chấm'), color: 'var(--skill-speaking)' },
  { key: 'teacherMeanPercent', label: msg('Giáo viên chấm'), color: 'var(--chart-success)' },
] as const;

/** Cột đôi theo Part: điểm TB của AI và của giáo viên trên cùng các cặp chấm đối chiếu */
export function AgreementChart({ rows }: { rows: AiGradingPart[] }) {
  const { t } = useTranslation();
  const data = rows
    .filter((row) => row.blindPairs > 0)
    .map((row) => ({ ...row, label: partShort(row.skill, row.part) }));
  return (
    <ChartFrame
      label={t('Biểu đồ so sánh điểm AI và giáo viên trên {{dataCount}} Part có chấm đối chiếu', {
        dataCount: data.length,
      })}
      table={
        <table>
          <caption>{t('Điểm trung bình AI và giáo viên (% thang) theo Part')}</caption>
          <thead>
            <tr>
              <th>Part</th>
              <th>{t('Cặp đối chiếu')}</th>
              <th>AI</th>
              <th>{t('Giáo viên')}</th>
              <th>{t('Độ lệch TB')}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.label}>
                <td>{partName(row.skill, row.part)}</td>
                <td>{row.blindPairs}</td>
                <td>{formatPct(row.pairAiMeanPercent)}</td>
                <td>{formatPct(row.teacherMeanPercent)}</td>
                <td>{formatPct(row.maePercent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <BarChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }} barGap={4}>
        {GRID}
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TICK} />
        <YAxis
          domain={[0, 100]}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
          width={40}
          tickFormatter={(value: number) => `${value}%`}
        />
        <Legend
          verticalAlign="top"
          align="left"
          iconType="square"
          iconSize={10}
          wrapperStyle={{ fontSize: 12, paddingBottom: 8 }}
          formatter={(value: string) => (
            <span className="text-muted-foreground">
              {t(AGREEMENT_SERIES.find((item) => item.key === value)?.label ?? value)}
            </span>
          )}
        />
        <Tooltip
          cursor={{ fill: 'var(--chart-primary)', fillOpacity: 0.06 }}
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as AiGradingPart | undefined;
            if (!active || !row) return null;
            return (
              <TooltipBox
                title={t('{{skill}} · {{blindPairs}} cặp', {
                  skill: partName(row.skill, row.part),
                  blindPairs: row.blindPairs,
                })}
                items={[
                  ...AGREEMENT_SERIES.map(({ key, label, color }) => ({
                    color,
                    label: t(label),
                    value: formatPct(row[key]),
                  })),
                  {
                    color: 'transparent',
                    label: t('Độ lệch TB'),
                    value: formatPct(row.maePercent),
                  },
                ]}
              />
            );
          }}
        />
        {AGREEMENT_SERIES.map(({ key, color }) => (
          <Bar
            key={key}
            dataKey={key}
            fill={color}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ChartFrame>
  );
}

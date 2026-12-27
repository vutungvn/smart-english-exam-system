import { useState } from 'react';
import {
  CalendarClock,
  ChartNoAxesColumn,
  ClipboardCheck,
  Mic,
  Target,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useGetProgressSkillsQuery,
  useGetScoreTrendQuery,
  type OpenSkillProgress,
  type ProgressOverview,
  type ScoreTrendPoint,
} from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { skillScaled, swSummary } from '@/features/dashboard/dashboard-progress';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { PRACTICE_PATH } from '@/features/practice/practice-meta';
import { cn } from '@/lib/utils';
import { PartAccuracyCard } from '../components/PartAccuracyCard';
import { ScoreTrendCard } from '../components/ScoreTrendCard';
import { WeakTopicsCard } from '../components/WeakTopicsCard';
import {
  formatPercent,
  formatShortDate,
  openTotal,
  percentOf,
  RANGE_LABEL,
  type ProgressRange,
} from '../progress-meta';
import { t, useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

const RANGES: readonly ProgressRange[] = ['30d', '90d', '1y', 'all'];

/** `/app/progress`: điểm theo thời gian, tỉ lệ đúng theo Part, chủ đề cần luyện thêm */
export function ProgressPage() {
  const { t } = useTranslation();
  const [range, setRange] = useState<ProgressRange>('90d');
  const { data, error, isLoading, isFetching, refetch } = useGetProgressSkillsQuery(range);
  // Cùng tham số với biểu đồ bên dưới nên RTK Query dùng chung một lần gọi
  const trendQuery = useGetScoreTrendQuery(range);
  const stats = data?.data;

  return (
    <div className="space-y-6">
      <title>{t('Tiến độ học tập – Smart English Exam')}</title>
      <PageHeader
        title={t('Tiến độ học tập')}
        description={t(
          'Tính từ các bài bạn đã nộp: điểm qua từng lần làm, Part làm tốt và chủ đề cần luyện thêm.',
        )}
        actions={
          <div
            role="radiogroup"
            aria-label={t('Khoảng thời gian')}
            className="flex rounded-2xl bg-card shadow-card p-1"
          >
            {RANGES.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={range === value}
                onClick={() => setRange(value)}
                className={cn(
                  'rounded-xl px-3 py-2 text-sm font-semibold transition-colors',
                  range === value
                    ? 'bg-primary text-white'
                    : 'text-muted-foreground hover:bg-accent',
                )}
              >
                {t(RANGE_LABEL[value])}
              </button>
            ))}
          </div>
        }
      />

      {isLoading ? (
        <ProgressSkeleton />
      ) : error && !stats ? (
        <div className="surface-card">
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        </div>
      ) : stats && stats.overview.submittedCount === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={ChartNoAxesColumn}
            title={
              range === 'all'
                ? t('Chưa có dữ liệu tiến độ')
                : t('Chưa có bài nộp trong {{range}}', {
                    range: t(RANGE_LABEL[range]).toLowerCase(),
                  })
            }
            description={t('Làm và nộp bài (cả đề hoặc luyện từng Part), tiến độ sẽ hiện ở đây.')}
          >
            <ButtonLink to={PRACTICE_PATH} className="h-11 w-auto px-5">
              {t('Luyện đề ngay')}
            </ButtonLink>
            {range !== 'all' && (
              <button
                type="button"
                onClick={() => setRange('all')}
                className="text-sm font-semibold text-primary hover:text-brand"
              >
                {t('Xem toàn bộ')}
              </button>
            )}
          </EmptyState>
        </div>
      ) : (
        stats && (
          <div className={cn('space-y-6 transition-opacity', isFetching && 'opacity-60')}>
            <OverviewTiles
              overview={stats.overview}
              openSkills={stats.openSkills}
              points={trendQuery.data?.data.points}
            />
            <ScoreTrendCard
              title={t('Điểm qua các lần làm bài')}
              description={t('Mỗi điểm là một bài đã nộp; rê chuột (hoặc chạm) để xem chi tiết.')}
              range={range}
            />
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              {stats.skills.length > 0 || stats.openSkills.length > 0 ? (
                <PartAccuracyCard
                  skills={stats.skills}
                  parts={stats.parts}
                  openSkills={stats.openSkills}
                  openParts={stats.openParts}
                />
              ) : (
                <section className="surface-card p-6 text-sm text-muted-foreground">
                  {t('Các bài đã nộp chưa có câu nào để thống kê.')}
                </section>
              )}
              <WeakTopicsCard data={stats} />
            </div>
          </div>
        )
      )}
    </div>
  );
}

interface Tile {
  icon: LucideIcon;
  label: string;
  value: string;
  note: string;
  className?: string;
}

/** Điểm TOEIC SW gần nhất từng kỹ năng; chưa làm đề SW đầy đủ thì % điểm trung bình các câu đã chấm */
function swTile(
  openSkills: OpenSkillProgress[],
  points: ScoreTrendPoint[] = [],
): Pick<Tile, 'value' | 'note'> {
  const speaking = skillScaled(swSummary(points, 'SPEAKING').latest, 'SPEAKING');
  const writing = skillScaled(swSummary(points, 'WRITING').latest, 'WRITING');
  if (speaking !== null || writing !== null) {
    return {
      value: `${speaking ?? '—'} · ${writing ?? '—'}`,
      note: t('Điểm TOEIC SW gần nhất (mỗi kỹ năng 0–200)'),
    };
  }
  const open = openTotal(openSkills);
  if (open.scored > 0) {
    const waiting = open.pending
      ? ` ${t('· {{pending}} câu chờ chấm', { pending: open.pending })}`
      : '';
    return {
      value: formatPercent(percentOf(open.earned, open.max)),
      note: t('Điểm TB · {{scored}} câu đã chấm{{waiting}}', { scored: open.scored, waiting }),
    };
  }
  return {
    value: '—',
    note: open.pending
      ? t('{{pending}} câu đang chờ AI chấm', { pending: open.pending })
      : t('Chưa làm câu Speaking/Writing'),
  };
}

function OverviewTiles({
  overview,
  openSkills,
  points,
}: {
  overview: ProgressOverview;
  openSkills: OpenSkillProgress[];
  /** undefined khi biểu đồ đang tải: ô Speaking · Writing tạm dùng điểm trung bình */
  points?: ScoreTrendPoint[];
}) {
  const { t } = useTranslation();
  const last = overview.lastSubmittedAt ? new Date(overview.lastSubmittedAt) : null;
  const tiles: Tile[] = [
    {
      icon: ClipboardCheck,
      label: t('Bài đã nộp'),
      value: `${overview.submittedCount}`,
      note: t('{{fullCount}} cả đề · {{partCount}} luyện Part', {
        fullCount: overview.fullCount,
        partCount: overview.partCount,
      }),
    },
    {
      icon: Target,
      label: t('Tỉ lệ đúng L/R'),
      value: formatPercent(overview.accuracy),
      note: t('{{choiceCorrect}}/{{choiceTotal}} câu trắc nghiệm', {
        choiceCorrect: overview.choiceCorrect,
        choiceTotal: overview.choiceTotal,
      }),
    },
    {
      icon: Trophy,
      label: t('Điểm TOEIC LR cao nhất'),
      value: overview.bestToeicScore === null ? '—' : `${overview.bestToeicScore}`,
      note:
        overview.latestToeicScore === null
          ? t('Làm một đề TOEIC LR đầy đủ để có điểm')
          : t('Gần nhất {{latestToeicScore}} / 990', {
              latestToeicScore: overview.latestToeicScore,
            }),
    },
    { icon: Mic, label: 'Speaking · Writing', ...swTile(openSkills, points) },
    {
      icon: CalendarClock,
      label: t('Lần nộp gần nhất'),
      value: last ? formatShortDate(last.toISOString()) : '—',
      note: last
        ? `${last.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })} · ${last.getFullYear()}`
        : '',
      // Ô thứ 5: trên lưới 2 cột (điện thoại, máy tính bảng) trải hết hàng cho cân
      className: 'col-span-2 xl:col-span-1',
    },
  ];

  return (
    <ul className="grid grid-cols-2 gap-3 lg:gap-6 xl:grid-cols-5">
      {tiles.map(({ icon: Icon, label, value, note, className }) => (
        <li key={label} className={cn('surface-card p-4 sm:p-5', className)}>
          <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
            <Icon className="size-5" />
          </span>
          <p className="mt-3 text-xs font-semibold text-subtle sm:text-sm">{label}</p>
          <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-3xl">
            {value}
          </p>
          {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
        </li>
      ))}
    </ul>
  );
}

function ProgressSkeleton() {
  return (
    <div aria-busy className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:gap-6 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={cn('h-36 animate-pulse surface-card', i === 4 && 'col-span-2 xl:col-span-1')}
          />
        ))}
      </div>
      <div className="h-96 animate-pulse surface-card" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 animate-pulse surface-card" />
        <div className="h-72 animate-pulse surface-card" />
      </div>
    </div>
  );
}

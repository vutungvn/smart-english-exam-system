import { useState } from 'react';
import { Link } from 'react-router';
import { Minus, PenLine, TrendingDown, TrendingUp } from 'lucide-react';
import type { OpenSkillProgress, ProgressOverview, ScoreTrend } from '@/api/generated';
import { BannerPattern } from '@/components/brand/BannerPattern';
import {
  formatPercent,
  openTotal,
  percentOf,
  PROFILE_PATH,
  PROGRESS_PATH,
} from '@/features/progress/progress-meta';
import { PRACTICE_PATH } from '@/features/practice/practice-meta';
import { skillScaled, swSummary, toeicSummary } from '../dashboard-progress';
import { t, useTranslation } from '@/i18n';

// Lời chào theo giờ Việt Nam
function getGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date()),
  );
  if (hour < 11) return t('Chào buổi sáng');
  if (hour < 14) return t('Chào buổi trưa');
  if (hour < 18) return t('Chào buổi chiều');
  return t('Chào buổi tối');
}

// Tên gọi: 2 từ cuối của họ tên ("Nguyễn Minh Anh" → "Minh Anh")
function getCallName(fullName: string): string {
  return fullName.trim().split(/\s+/).slice(-2).join(' ');
}

interface WelcomeCardProps {
  fullName?: string;
  /** undefined khi đang tải */
  trend?: ScoreTrend;
  overview?: ProgressOverview;
  /** Điểm Speaking/Writing theo kỹ năng (tính tỉ lệ điểm khi chưa làm đề đầy đủ) */
  openSkills?: OpenSkillProgress[];
  /** Không tải được số liệu: ẩn ô điểm thay vì để khung chờ mãi */
  failed?: boolean;
}

export function WelcomeCard({ fullName, trend, overview, openSkills, failed }: WelcomeCardProps) {
  const { t } = useTranslation();
  // Tính một lần khi mở trang, không đổi theo từng lần render
  const [greeting] = useState(getGreeting);
  const target = trend?.targetScore ?? null;

  return (
    <section className="@container relative flex overflow-hidden rounded-3xl bg-linear-to-br from-brand to-brand-deep p-5 text-white shadow-card sm:p-6">
      <BannerPattern />

      {/* Màn hẹp: lời chào → điểm → nút; đủ rộng thì ô điểm sang cột phải */}
      <div className="relative grid grid-cols-1 w-full content-center gap-4 @xl:grid-cols-[minmax(0,1fr)_15rem] @xl:gap-x-5">
        <div className="min-w-0 @xl:self-end">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {greeting}
            {fullName ? `, ${getCallName(fullName)}` : ''}
          </h1>
          <p className="mt-2 text-sm text-pretty sm:text-base">
            {target ? (
              t('Cùng tiến gần hơn tới mục tiêu {{target}} điểm hôm nay nhé!', { target })
            ) : (
              <>
                {t('Đặt điểm mục tiêu để theo dõi tiến độ.')}{' '}
                <Link to={PROFILE_PATH} className="font-semibold underline underline-offset-4">
                  {t('Đặt mục tiêu')}
                </Link>
              </>
            )}
          </p>
        </div>

        {!failed && (
          <div className="@xl:col-start-2 @xl:row-span-2 @xl:row-start-1 @xl:self-center">
            <ScoreBox trend={trend} overview={overview} openSkills={openSkills} target={target} />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 @xl:flex @xl:flex-wrap @xl:gap-3 @xl:self-start">
          <Link
            to={PRACTICE_PATH}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold whitespace-nowrap text-(color:--brand) transition-colors hover:bg-accent dark:hover:bg-white/90"
          >
            <PenLine className="size-4 max-sm:hidden" />
            {t('Làm bài thi thử')}
          </Link>
          <Link
            to={PROGRESS_PATH}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-white/30 bg-navy/35 px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-navy/50"
          >
            {t('Xem tiến độ')}
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Có bài TOEIC LR: điểm gần nhất, tiến độ tới mục tiêu, tăng giảm so với lần trước. Chỉ có đề TOEIC
 * SW: điểm Speaking, Writing gần nhất. Chưa làm đề đầy đủ: % điểm đạt mọi câu. Chưa nộp: lời nhắc.
 */
function ScoreBox({
  trend,
  overview,
  openSkills = [],
  target,
}: {
  trend?: ScoreTrend;
  overview?: ProgressOverview;
  openSkills?: OpenSkillProgress[];
  target: number | null;
}) {
  const { t } = useTranslation();
  const box = 'w-full rounded-2xl border border-white/25 bg-navy/45 p-4 backdrop-blur-md sm:p-5';
  if (!trend || !overview) {
    return <div aria-busy className={`${box} h-40 animate-pulse`} />;
  }

  const { latest, previous } = toeicSummary(trend.points);
  if (latest?.scaledScore != null) {
    const score = latest.scaledScore;
    const delta = previous?.scaledScore != null ? score - previous.scaledScore : null;
    const progress = target ? Math.min(100, Math.round((score / target) * 100)) : null;
    const DeltaIcon = delta === null || delta === 0 ? Minus : delta > 0 ? TrendingUp : TrendingDown;
    return (
      <div className={box}>
        <p className="text-xs font-semibold">{t('Điểm TOEIC LR gần nhất')}</p>
        <p className="mt-1">
          <span className="text-4xl font-bold tracking-tight">{score}</span>
          <span className="text-sm font-medium text-white/85"> / 990</span>
        </p>
        {progress !== null && (
          <>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-highlight" style={{ width: `${progress}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-xs text-white/85">
              <span>
                {t('Mục tiêu')} {target}
              </span>
              <span className="font-semibold text-white">{progress}%</span>
            </div>
          </>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold">
          <DeltaIcon className="size-4 text-highlight" />
          {delta === null
            ? t('Lần đầu làm đề TOEIC LR')
            : t('{{value}}{{delta}} điểm so với lần trước', { value: delta > 0 ? '+' : '', delta })}
        </p>
      </div>
    );
  }

  const speaking = skillScaled(swSummary(trend.points, 'SPEAKING').latest, 'SPEAKING');
  const writing = skillScaled(swSummary(trend.points, 'WRITING').latest, 'WRITING');
  if (speaking !== null || writing !== null) {
    const items = [
      { label: 'Speaking', value: speaking },
      { label: 'Writing', value: writing },
    ];
    return (
      <div className={box}>
        <p className="text-xs font-semibold">{t('Điểm TOEIC SW gần nhất')}</p>
        <dl className="mt-2 grid grid-cols-2 gap-3">
          {items.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-xs text-white/85">{label}</dt>
              <dd className="mt-0.5">
                <span className="text-3xl font-bold tracking-tight">{value ?? '—'}</span>
                <span className="text-sm font-medium text-white/85"> / 200</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-white/85">
          {t('Làm một đề TOEIC LR đầy đủ để có điểm Listening, Reading.')}
        </p>
      </div>
    );
  }

  // Câu trắc nghiệm 1 điểm + câu Speaking/Writing theo thang của dạng câu
  const open = openTotal(openSkills);
  const percent = percentOf(overview.choiceCorrect + open.earned, overview.choiceTotal + open.max);
  return (
    <div className={box}>
      <p className="text-xs font-semibold">{t('Tỉ lệ điểm đạt')}</p>
      <p className="mt-1 text-4xl font-bold tracking-tight">{formatPercent(percent)}</p>
      <p className="mt-2 text-xs text-white/85">
        {overview.submittedCount === 0
          ? t('Nộp bài đầu tiên để bắt đầu theo dõi tiến độ.')
          : t('Qua {{submittedCount}} bài đã nộp. Làm một đề TOEIC đầy đủ để có điểm quy đổi.', {
              submittedCount: overview.submittedCount,
            })}
      </p>
    </div>
  );
}

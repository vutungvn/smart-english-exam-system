import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Clock3, FilePlus2, Play } from 'lucide-react';
import { useListInProgressAttemptsQuery, type InProgressAttempt } from '@/api/generated';
import { useCountdown } from '@/features/practice/attempt/use-countdown';
import {
  attemptPath,
  attemptScope,
  formatClock,
  isPracticeSet,
  PRACTICE_PATH,
} from '@/features/practice/practice-meta';
import { useTranslation } from '@/i18n';

/** Bài làm dở gần nhất (cả đề có đồng hồ theo giờ server; luyện Part không đếm giờ) */
export function InProgressExamCard() {
  const { data, isLoading } = useListInProgressAttemptsQuery();
  const attempt = data?.data[0];

  if (isLoading) {
    return <div aria-busy className="h-64 animate-pulse surface-card" />;
  }
  if (!attempt) return <NoAttemptCard />;
  return <AttemptCard key={`${attempt.id}-${data?.data.length}`} attempt={attempt} />;
}

function AttemptCard({ attempt }: { attempt: InProgressAttempt }) {
  const { t } = useTranslation();
  // Mốc hết giờ theo đồng hồ máy, quy từ số giây còn lại server trả về (không lệch giờ máy)
  const [deadline] = useState(() =>
    attempt.remainingSeconds === null ? null : Date.now() + attempt.remainingSeconds * 1000,
  );
  const remaining = useCountdown(deadline);
  const percent = attempt.totalQuestions
    ? Math.round((attempt.answeredCount / attempt.totalQuestions) * 100)
    : 0;

  return (
    <section className="surface-card relative flex flex-col overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-1.5 before:bg-warning p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-on-warning-soft">
          <span className="size-1.5 rounded-full bg-warning" />
          {t('Đang làm dở')}
        </span>
        {remaining !== null && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-warning-soft tabular-nums">
            <Clock3 className="size-4" />
            {t('Còn {{remaining}}', { remaining: formatClock(remaining) })}
          </span>
        )}
      </div>

      <h2 className="mt-4 text-lg font-bold text-foreground">{attempt.exam.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {attempt.section || isPracticeSet(attempt.exam)
          ? t('{{attempt}} · không tính giờ', { attempt: attemptScope(attempt) })
          : t('Làm cả đề · {{durationMinutes}} phút', {
              durationMinutes: attempt.exam.durationMinutes,
            })}
      </p>

      <div className="mt-5 flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{t('Tiến độ')}</span>
        <span className="font-semibold text-foreground">
          {t('{{answeredCount}}/{{totalQuestions}} câu · {{percent}}%', {
            answeredCount: attempt.answeredCount,
            totalQuestions: attempt.totalQuestions,
            percent,
          })}
        </span>
      </div>
      <div className="mt-2 mb-6 h-2 overflow-hidden rounded-full bg-warning-soft">
        <div className="h-full rounded-full bg-warning" style={{ width: `${percent}%` }} />
      </div>

      <Link
        to={attemptPath(attempt.id)}
        className="mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-white transition-colors hover:bg-brand"
      >
        <Play className="size-4" />
        {t('Làm tiếp')}
      </Link>
    </section>
  );
}

function NoAttemptCard() {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col surface-card p-6">
      <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-primary">
        <FilePlus2 className="size-5" />
      </span>
      <h2 className="mt-4 text-lg font-bold text-foreground">{t('Không có bài làm dở')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t('Chọn một đề để làm cả đề có tính giờ, hoặc luyện riêng từng Part không tính giờ.')}
      </p>
      <Link
        to={PRACTICE_PATH}
        className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-white transition-colors hover:bg-brand"
      >
        {t('Chọn đề luyện')}
        <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

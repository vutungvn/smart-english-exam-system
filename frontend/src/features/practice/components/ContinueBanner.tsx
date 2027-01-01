import { Clock3, Play, Timer } from 'lucide-react';
import type { InProgressAttempt } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { useRemaining } from '../attempt/use-countdown';
import {
  attemptPath,
  attemptScope,
  examHomePath,
  formatClock,
  isPracticeSet,
} from '../practice-meta';
import { useTranslation } from '@/i18n';

/** Bài đang làm dở gần nhất: vào lại trang luyện đề là thấy ngay nút "Làm tiếp" */
export function ContinueBanner({
  attempt,
  loadedAt,
}: {
  attempt: InProgressAttempt;
  loadedAt?: number;
}) {
  const { t } = useTranslation();
  const remaining = useRemaining(attempt.remainingSeconds, loadedAt);
  const percent = attempt.totalQuestions
    ? Math.round((attempt.answeredCount / attempt.totalQuestions) * 100)
    : 0;
  const scope = attemptScope(attempt);

  return (
    <section
      aria-label={t('Bài đang làm dở')}
      className="flex flex-col gap-4 rounded-3xl bg-warning-soft p-4 text-on-warning-soft shadow-card sm:flex-row sm:items-center sm:p-5"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-card">
          <Clock3 className="size-6" />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-lg font-semibold text-foreground">
            <span className="min-w-0 wrap-break-word">
              {t('Bạn đang làm dở {{title}}', { title: attempt.exam.title })}
            </span>
            {remaining !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-on-warning-soft tabular-nums">
                <Timer className="size-3.5" />
                {t('còn {{remainingSeconds}}', {
                  remainingSeconds: formatClock(remaining),
                })}
              </span>
            )}
          </p>
          <p className="mt-0.5 text-sm tabular-nums">
            {t('{{scope}} · Đã làm {{answeredCount}}/{{totalQuestions}} câu · {{percent}}%', {
              scope,
              answeredCount: attempt.answeredCount,
              totalQuestions: attempt.totalQuestions,
              percent,
            })}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ButtonLink
          to={examHomePath(attempt.exam)}
          variant="ghost"
          className="flex-1 bg-card px-4 text-foreground sm:w-auto"
        >
          {isPracticeSet(attempt.exam) ? t('Bộ luyện tập') : t('Xem đề')}
        </ButtonLink>
        <ButtonLink to={attemptPath(attempt.id)} className="flex-1 px-5 sm:w-auto">
          <Play />
          {t('Làm tiếp')}
        </ButtonLink>
      </div>
    </section>
  );
}

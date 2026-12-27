import { useState } from 'react';
import { CircleAlert, Lightbulb, LoaderCircle, RotateCw, Sparkles } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useGetAiExplanationQuery,
  useGetMyAiQuotasQuery,
  type AiExplanation,
  type AiQuota,
  type ReviewQuestion,
} from '@/api/generated';
import { fillBlankNumbers } from '@/features/question-bank/blanks';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

interface AiExplanationPanelProps {
  attemptId: string;
  question: ReviewQuestion;
  /** Reading Part 6: AI ghi chỗ trống dạng [n] (lời giải thích dùng chung mọi đề), đổi sang số câu */
  blanks?: Map<number, number>;
}

/** Đổi [n] sang số câu của đề trong mọi đoạn chữ tiếng Việt của lời giải thích */
function withBlankNumbers(
  explanation: AiExplanation,
  blanks: Map<number, number> | undefined,
): AiExplanation {
  if (!blanks?.size) return explanation;
  const fill = (text: string) => fillBlankNumbers(text, blanks);
  return {
    ...explanation,
    summary: fill(explanation.summary),
    options: explanation.options.map((item) => ({ ...item, reason: fill(item.reason) })),
    keyPoints: explanation.keyPoints.map((point) => ({ ...point, note: fill(point.note) })),
    tip: fill(explanation.tip),
  };
}

/**
 * "Giải thích bằng AI" của một câu trắc nghiệm ở màn xem lại. Chỉ gọi API khi học viên bấm: AI sinh
 * mới thì tốn 1 lượt trong ngày, câu đã có lời giải thích sẵn (người khác hỏi trước) thì không tốn
 */
export function AiExplanationPanel({ attemptId, question, blanks }: AiExplanationPanelProps) {
  const { t } = useTranslation();
  const [requested, setRequested] = useState(false);
  const { data, error, isFetching, refetch } = useGetAiExplanationQuery(
    { id: attemptId, examQuestionId: question.examQuestionId },
    { skip: !requested },
  );
  const quota = useGetMyAiQuotasQuery().data?.data.explanation;
  const explanation = data?.data;

  if (explanation) {
    return (
      <ExplanationView explanation={withBlankNumbers(explanation, blanks)} question={question} />
    );
  }

  if (isFetching) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full rounded-2xl border border-primary/20 bg-accent/40 px-4 py-3"
      >
        <p className="flex items-center gap-2 text-sm font-semibold text-brand">
          <LoaderCircle className="size-4 animate-spin" />
          {t('AI đang viết lời giải thích…')}
        </p>
        <div className="mt-3 space-y-2" aria-hidden>
          <div className="h-3 w-11/12 animate-pulse rounded bg-card" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-card" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-card" />
        </div>
      </div>
    );
  }

  if (error) {
    const apiError = toApiError(error);
    // Hết lượt: thử lại cũng vậy cho tới khi sang ngày mới
    const quotaExceeded = apiError.code === 'AI_QUOTA_EXCEEDED';
    return (
      <div
        role="alert"
        className={cn(
          'flex w-full flex-wrap items-start gap-x-3 gap-y-2 rounded-2xl px-4 py-3 text-sm',
          quotaExceeded
            ? 'bg-warning-soft text-on-warning-soft'
            : 'bg-danger-soft text-destructive',
        )}
      >
        <CircleAlert className="mt-0.5 size-4 shrink-0" />
        <p className="min-w-0 flex-1">{apiError.message}</p>
        {!quotaExceeded && (
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1 font-semibold hover:underline"
          >
            <RotateCw className="size-3.5" />
            {t('Thử lại')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <button
        type="button"
        onClick={() => setRequested(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-accent px-3.5 py-2 text-sm font-semibold text-brand transition-colors hover:border-primary/60"
      >
        <Sparkles className="size-4" />
        {t('Giải thích bằng AI')}
      </button>
      {quota && <QuotaHint quota={quota} />}
    </div>
  );
}

function QuotaHint({ quota }: { quota: AiQuota }) {
  const { t } = useTranslation();
  if (quota.remaining > 0) {
    return (
      <span className="text-xs text-subtle tabular-nums">
        {t('Còn {{remaining}}/{{limit}} lượt hôm nay', {
          remaining: quota.remaining,
          limit: quota.limit,
        })}
      </span>
    );
  }
  return (
    <span className="text-xs text-on-warning-soft">
      {t('Hết lượt hôm nay (lượt mới lúc {{resetAt}}); câu đã có lời giải thích sẵn vẫn xem được', {
        resetAt: formatTime(quota.resetAt),
      })}
    </span>
  );
}

function ExplanationView({
  explanation,
  question,
}: {
  explanation: AiExplanation;
  question: ReviewQuestion;
}) {
  const { t } = useTranslation();
  const { quota } = explanation;
  return (
    <section
      aria-label={t('Giải thích bằng AI câu {{number}}', { number: question.number })}
      className="w-full rounded-2xl border border-primary/20 bg-accent/40 px-4 py-3 text-sm leading-relaxed"
    >
      <h3 className="flex flex-wrap items-center gap-2 font-semibold text-brand">
        <Sparkles className="size-4" />
        {t('Giải thích bằng AI')}
        {explanation.model === 'fake' && (
          <span className="rounded-full bg-warning/20 px-2 py-0.5 text-xs font-semibold text-on-warning-soft">
            {t('Dữ liệu mẫu')}
          </span>
        )}
      </h3>
      <p className="mt-2 wrap-break-word whitespace-pre-line text-foreground">
        {explanation.summary}
      </p>

      <ul aria-label={t('Từng phương án')} className="mt-3 space-y-2">
        {explanation.options.map((item) => {
          const option = question.options.find((o) => o.label === item.label);
          const correct = option?.isCorrect ?? false;
          const chosen = !!option && option.id === question.selectedOptionId;
          return (
            <li
              key={item.label}
              className={cn(
                'flex gap-3 rounded-xl px-3 py-2',
                correct ? 'bg-success-soft' : chosen ? 'bg-danger-soft' : 'bg-card',
              )}
            >
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  correct
                    ? 'bg-skill-listening text-white dark:bg-success'
                    : chosen
                      ? 'bg-destructive text-white'
                      : 'bg-background text-muted-foreground',
                )}
              >
                {item.label}
              </span>
              <p className="min-w-0 flex-1 wrap-break-word text-foreground">
                {chosen && (
                  <span
                    className={cn(
                      'mr-1.5 font-semibold',
                      correct ? 'text-success' : 'text-destructive',
                    )}
                  >
                    {t('Bạn chọn ·')}
                  </span>
                )}
                {item.reason}
              </p>
            </li>
          );
        })}
      </ul>

      {explanation.keyPoints.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-subtle">{t('Từ vựng, ngữ pháp cần nhớ')}</p>
          <ul className="mt-1.5 space-y-1">
            {explanation.keyPoints.map((point) => (
              <li key={point.term} className="wrap-break-word text-foreground">
                <span className="font-semibold text-foreground">{point.term}</span>: {point.note}
              </li>
            ))}
          </ul>
        </div>
      )}

      {explanation.tip && (
        <p className="mt-3 flex gap-2 rounded-xl bg-card px-3 py-2 text-foreground">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" />
          <span className="min-w-0 wrap-break-word">
            <span className="font-semibold text-foreground">{t('Mẹo:')} </span>
            {explanation.tip}
          </span>
        </p>
      )}

      <p className="mt-3 text-xs text-subtle">
        {t(
          'Nội dung do AI tạo, có thể chưa chính xác; hãy đối chiếu với đáp án và giải thích của giáo viên. {{value}}',
          {
            value: explanation.cached
              ? t('Lời giải thích có sẵn, không tính lượt.')
              : t('Còn {{remaining}}/{{limit}} lượt hôm nay.', {
                  remaining: quota.remaining,
                  limit: quota.limit,
                }),
          },
        )}
      </p>
    </section>
  );
}

/** "14:00" theo giờ máy học viên */
function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' });
}

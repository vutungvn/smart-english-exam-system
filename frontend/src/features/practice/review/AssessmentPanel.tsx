import { PERMISSION, useHasPermission } from '@/features/auth/permissions';
import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  Hourglass,
  AudioLines,
  Loader2,
  MessageSquareText,
  RotateCcw,
  SpellCheck2,
  TriangleAlert,
  UserCheck,
  WandSparkles,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useRegradeAssessmentMutation, type QuestionAssessment } from '@/api/generated';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatTime } from '../practice-meta';
import { scoreLevel } from './review-meta';
import { msg, useTranslation, type Msg } from '@/i18n';

/** speaking: bài nói (có transcript, Part 1 có điểm con) · writing: bài viết (có câu sửa) */
export type AssessmentKind = 'speaking' | 'writing';

interface AssessmentPanelProps {
  attemptId: string;
  assessment: QuestionAssessment;
  kind: AssessmentKind;
  /** Bản AI để đối chiếu khi assessment là bản giáo viên chấm lại (SPRINT-91) */
  aiAssessment?: QuestionAssessment | null;
}

const KIND_TEXT: Record<AssessmentKind, { rubric: Msg; improved: Msg; answer: Msg }> = {
  speaking: {
    rubric: msg('Theo rubric TOEIC Speaking, không phải điểm chính thức của ETS'),
    improved: msg('Câu trả lời gợi ý'),
    answer: msg('bài nói'),
  },
  writing: {
    rubric: msg('Theo rubric TOEIC Writing, không phải điểm chính thức của ETS'),
    improved: msg('Bài viết lại gợi ý'),
    answer: msg('bài viết'),
  },
};

const LEVEL_TONE = {
  high: 'bg-success-soft text-success',
  mid: 'bg-accent text-brand-deep',
  low: 'bg-danger-soft text-on-danger-soft',
} as const;

/**
 * Kết quả AI chấm một câu Speaking/Writing (SPRINT-86): điểm câu (Speaking Part 1 kèm 2 điểm con),
 * điểm tiêu chí, nhận xét, lời nói AI nghe được (Speaking), câu sửa (Writing), bài làm gợi ý; đang
 * chấm thì báo chờ, chấm lỗi thì có nút "Chấm lại" (tối đa 2 lần). Giáo viên đã chấm lại thì hiện bản
 * giáo viên (điểm chính thức), bản AI thu gọn bên dưới để đối chiếu
 */
export function AssessmentPanel({
  attemptId,
  assessment,
  kind,
  aiAssessment,
}: AssessmentPanelProps) {
  const { t } = useTranslation();
  const text = KIND_TEXT[kind];
  const byTeacher = assessment.grader === 'TEACHER';
  if (assessment.status === 'PENDING') {
    return <PendingNote assessment={assessment} answer={t(text.answer)} />;
  }
  if (assessment.status === 'FAILED') {
    return <FailedNote attemptId={attemptId} assessment={assessment} kind={kind} />;
  }

  const score = assessment.score ?? 0;
  const level = scoreLevel(score, assessment.maxScore);
  return (
    <section
      aria-label={byTeacher ? t('Kết quả giáo viên chấm') : t('Kết quả AI chấm')}
      className={cn(
        'mt-4 space-y-4 rounded-2xl border p-4',
        byTeacher
          ? 'border-skill-speaking/25 bg-skill-speaking-soft/60'
          : 'border-primary/20 bg-accent/50',
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={cn(
            'inline-flex items-baseline gap-1 rounded-2xl px-3 py-1.5 font-bold tabular-nums',
            LEVEL_TONE[level],
          )}
        >
          <span className="text-2xl">{score}</span>
          <span className="text-sm">/ {assessment.maxScore}</span>
        </span>
        <div className="min-w-0 flex-1">
          {byTeacher ? (
            <>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <UserCheck className="size-4 text-skill-speaking" />
                {assessment.reviewerName
                  ? t('Giáo viên {{reviewerName}} đã chấm lại', {
                      reviewerName: assessment.reviewerName,
                    })
                  : t('Giáo viên đã chấm lại')}
              </p>
              <p className="text-xs text-subtle">
                {t('Điểm chính thức, thay cho điểm AI ước lượng')}
              </p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Bot className="size-4 text-brand" />
                {t('Điểm ước lượng do AI chấm')}
              </p>
              <p className="text-xs text-subtle">{t(text.rubric)}</p>
            </>
          )}
        </div>
      </div>

      {assessment.subScores.length > 0 && (
        <ul aria-label={t('Điểm thành phần')} className="flex flex-wrap gap-2 text-sm">
          {assessment.subScores.map((item) => (
            <li
              key={item.key}
              className="rounded-xl bg-card px-3 py-1.5 font-semibold text-foreground ring-1 ring-border"
            >
              {t(item.label)}:{' '}
              <span className="text-foreground tabular-nums">
                {item.score}/{item.max}
              </span>
            </li>
          ))}
        </ul>
      )}

      {assessment.criteria.length > 0 && (
        <dl
          className={cn(
            'grid grid-cols-1 gap-2 sm:grid-cols-2',
            assessment.criteria.length > 4 && 'lg:grid-cols-3',
          )}
        >
          {assessment.criteria.map((criterion) => (
            <div key={criterion.key} className="rounded-xl bg-card px-3 py-2 ring-1 ring-border">
              <div className="flex items-center justify-between gap-2 text-xs">
                <dt className="font-semibold text-foreground">{t(criterion.label)}</dt>
                <dd className="font-bold text-foreground tabular-nums">{criterion.score}/5</dd>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-background">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(criterion.score / 5) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </dl>
      )}

      {kind === 'speaking' && assessment.transcript && (
        <div className="text-sm">
          <h4 className="mb-1 flex items-center gap-2 font-semibold text-foreground">
            <AudioLines className="size-4 text-brand" />
            {t('AI nghe được bạn nói')}
          </h4>
          <p className="rounded-xl bg-card px-3 py-2 leading-relaxed wrap-break-word whitespace-pre-line text-foreground italic ring-1 ring-border">
            {assessment.transcript}
          </p>
        </div>
      )}

      {assessment.feedback && (
        <div className="text-sm leading-relaxed text-foreground">
          <h4 className="mb-1 flex items-center gap-2 font-semibold">
            <MessageSquareText className="size-4 text-brand" />
            {t('Nhận xét')}
          </h4>
          <p className="wrap-break-word whitespace-pre-line">{assessment.feedback}</p>
        </div>
      )}

      {assessment.corrections.length > 0 && (
        <div className="text-sm">
          <h4 className="mb-2 flex items-center gap-2 font-semibold text-foreground">
            <SpellCheck2 className="size-4 text-brand" />
            {t('Câu cần sửa ({{correctionsCount}})', {
              correctionsCount: assessment.corrections.length,
            })}
          </h4>
          <ul className="space-y-2">
            {assessment.corrections.map((item, index) => (
              <li key={index} className="rounded-xl bg-card px-3 py-2 ring-1 ring-border">
                <p className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-2">
                  <span className="text-destructive line-through decoration-destructive/50 wrap-break-word">
                    {item.original}
                  </span>
                  <ArrowRight className="hidden size-4 shrink-0 text-subtle sm:mt-0.5 sm:block" />
                  <span className="font-semibold text-success wrap-break-word">
                    {item.corrected}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{item.explanation}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {assessment.improvedAnswer && (
        <details className="group rounded-xl bg-card px-3 py-2 text-sm ring-1 ring-border">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-foreground select-none [&::-webkit-details-marker]:hidden">
            <WandSparkles className="size-4 text-primary" />
            {t(text.improved)}
            <span className="ml-auto text-xs font-medium text-primary group-open:hidden">
              {t('Xem')}
            </span>
            <span className="ml-auto hidden text-xs font-medium text-primary group-open:inline">
              {t('Thu gọn')}
            </span>
          </summary>
          <p className="mt-2 leading-relaxed wrap-break-word whitespace-pre-line text-foreground">
            {assessment.improvedAnswer}
          </p>
        </details>
      )}

      {byTeacher && aiAssessment && (
        <details className="group rounded-xl bg-card px-3 py-2 text-sm ring-1 ring-border">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-foreground select-none [&::-webkit-details-marker]:hidden">
            <Bot className="size-4 text-brand" />
            {t('Bản AI chấm (để đối chiếu)')}
            {aiAssessment.score !== null && (
              <span className="text-xs font-medium text-subtle tabular-nums">
                {aiAssessment.score}/{aiAssessment.maxScore}
              </span>
            )}
            <span className="ml-auto text-xs font-medium text-primary group-open:hidden">
              {t('Xem')}
            </span>
            <span className="ml-auto hidden text-xs font-medium text-primary group-open:inline">
              {t('Thu gọn')}
            </span>
          </summary>
          {aiAssessment.status === 'DONE' ? (
            <AssessmentPanel attemptId={attemptId} assessment={aiAssessment} kind={kind} />
          ) : (
            <p className="mt-2 text-muted-foreground">
              {aiAssessment.status === 'FAILED'
                ? t('AI chưa chấm được câu này: {{errorMessage}}.', {
                    errorMessage: aiAssessment.errorMessage ?? t('kết quả không hợp lệ'),
                  })
                : t('AI chưa chấm xong câu này.')}
            </p>
          )}
        </details>
      )}
    </section>
  );
}

function PendingNote({ assessment, answer }: { assessment: QuestionAssessment; answer: string }) {
  const { t } = useTranslation();
  return (
    <p className="mt-4 flex items-start gap-2 rounded-2xl bg-warning-soft px-4 py-3 text-sm font-semibold text-on-warning-soft">
      {assessment.nextRunAt ? (
        <Hourglass className="mt-0.5 size-4 shrink-0" />
      ) : (
        <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" />
      )}
      {assessment.nextRunAt
        ? t('AI tạm hết lượt hôm nay, bài sẽ được chấm tiếp sau {{nextRunAt}}.', {
            nextRunAt: formatTime(assessment.nextRunAt),
          })
        : t('AI đang chấm {{answer}} này, kết quả tự hiện khi chấm xong.', { answer })}
    </p>
  );
}

function FailedNote({ attemptId, assessment }: AssessmentPanelProps) {
  const { t } = useTranslation();
  const [regrade, { isLoading }] = useRegradeAssessmentMutation();
  const [error, setError] = useState<string>();
  const allowed = useHasPermission(PERMISSION.REGRADE_CREATE);
  const canRegrade = allowed && assessment.regradesLeft > 0;

  const run = async () => {
    setError(undefined);
    try {
      await regrade({ id: attemptId, assessmentId: assessment.id }).unwrap();
    } catch (cause) {
      setError(toApiError(cause).message);
    }
  };

  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-destructive/20 bg-danger-soft px-4 py-3 text-sm text-on-danger-soft">
      <p className="flex items-start gap-2 font-semibold">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        {t('Chưa chấm được câu này: {{errorMessage}}', {
          errorMessage: assessment.errorMessage ?? t('AI không trả kết quả hợp lệ.'),
        })}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          disabled={!canRegrade || isLoading}
          onClick={() => void run()}
          className="h-9 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
        >
          {isLoading ? <Loader2 className="animate-spin" /> : <RotateCcw />}
          {t('Chấm lại')}
        </Button>
        <span className="text-xs">
          {!allowed
            ? t('Bạn không có quyền yêu cầu chấm lại')
            : canRegrade
              ? t('Còn {{regradesLeft}} lượt chấm lại', { regradesLeft: assessment.regradesLeft })
              : t('Đã hết lượt chấm lại, vui lòng liên hệ giáo viên')}
        </span>
      </div>
      {error && <p className="text-xs font-semibold">{error}</p>}
    </div>
  );
}

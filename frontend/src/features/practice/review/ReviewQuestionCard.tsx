import type { ReactNode } from 'react';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import {
  BookmarkCheck,
  Check,
  Lightbulb,
  Mic,
  MicOff,
  NotebookPen,
  Sparkles,
  X,
} from 'lucide-react';
import type { ReviewQuestion } from '@/api/generated';
import { QuestionMedia } from '@/components/QuestionMedia';
import { MediaAudio } from '@/components/media/MediaAudio';
import { AskTutorButton } from '@/features/ai-chat/components/AskTutorButton';
import { cn } from '@/lib/utils';
import { countWords } from '../practice-meta';
import { AiExplanationPanel } from './AiExplanationPanel';
import { BlankDirection } from '@/features/question-bank/components/GroupContent';
import { AssessmentPanel } from './AssessmentPanel';
import { ReviewRequestBox } from './ReviewRequestBox';
import { OUTCOME_META } from './review-meta';
import { useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

interface ReviewQuestionCardProps {
  attemptId: string;
  question: ReviewQuestion;
  /** Reading Part 6: thứ tự chỗ trống → số câu của đề, để đổi [n] trong câu hỏi và lời giải thích AI */
  blanks?: Map<number, number>;
}

/**
 * Một câu ở màn xem lại: kết quả, lựa chọn của học viên so với đáp án đúng, giải thích, bài mẫu;
 * câu trắc nghiệm có thêm "Giải thích bằng AI"; câu nào cũng hỏi trợ giảng được
 */
export function ReviewQuestionCard({ attemptId, question, blanks }: ReviewQuestionCardProps) {
  const { t } = useTranslation();
  const meta = OUTCOME_META[question.outcome];
  const choice = question.type === 'SINGLE_CHOICE';
  const can = useCan();

  return (
    <article
      id={`q-${question.examQuestionId}`}
      aria-label={t('Câu {{number}}: {{label}}', { number: question.number, label: t(meta.label) })}
      tabIndex={-1} // nhận focus khi mở thẳng tới câu từ nguồn của trợ giảng AI
      className="scroll-mt-28 surface-card p-5 outline-none sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums',
            meta.number,
          )}
        >
          {question.number}
        </span>
        <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', meta.badge)}>
          {t(meta.label)}
          {question.outcome === 'SCORED' &&
            question.assessment &&
            ` ${t('· {{score}}/{{maxScore}} điểm', { score: question.assessment.score, maxScore: question.assessment.maxScore })}`}
        </span>
        {question.isFlagged && (
          <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-on-warning-soft">
            <BookmarkCheck className="size-3.5" />
            {t('Đã đánh dấu')}
          </span>
        )}
      </div>

      {(question.imageUrl || question.audioUrl) && (
        // Có cả ảnh và audio thì chia 2 cột; chỉ một thứ (L2, S3, S4 chỉ có audio) thì dùng hết chiều rộng
        <div
          className={cn(
            'mt-4 grid gap-3',
            question.imageUrl && question.audioUrl && 'sm:grid-cols-2',
          )}
        >
          {question.imageUrl && (
            <QuestionMedia kind="image" url={question.imageUrl} openable={false} />
          )}
          {question.audioUrl && <QuestionMedia kind="audio" url={question.audioUrl} />}
        </div>
      )}

      <p className="mt-4 text-base leading-relaxed font-semibold wrap-break-word whitespace-pre-line text-foreground">
        {blanks ? <BlankDirection content={question.content} blanks={blanks} /> : question.content}
      </p>

      {choice ? (
        <ChoiceReview question={question} />
      ) : (
        <>
          {question.type === 'WRITTEN_RESPONSE' ? (
            <WritingReview question={question} />
          ) : (
            <SpeakingReview question={question} />
          )}
          {question.assessment && (
            <AssessmentPanel
              attemptId={attemptId}
              assessment={question.assessment}
              aiAssessment={question.aiAssessment}
              kind={question.type === 'WRITTEN_RESPONSE' ? 'writing' : 'speaking'}
            />
          )}
          {can(PERMISSION.REGRADE_CREATE) && (
            <ReviewRequestBox attemptId={attemptId} question={question} />
          )}
        </>
      )}

      {question.sampleAnswer && (
        <Note
          icon={<Sparkles className="size-4" />}
          title={t('Bài mẫu')}
          tone="bg-accent/60 text-foreground"
        >
          <p className="wrap-break-word whitespace-pre-line">{question.sampleAnswer}</p>
        </Note>
      )}

      {question.explanation && (
        // Câu sai hoặc bỏ trống: mở sẵn giải thích; câu đúng thì gọn lại
        <details
          open={question.outcome !== 'CORRECT'}
          className="group mt-4 rounded-2xl border border-border bg-surface-low px-4 py-3"
        >
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground select-none [&::-webkit-details-marker]:hidden">
            <Lightbulb className="size-4 text-warning" />
            {choice ? t('Giải thích đáp án') : t('Gợi ý cách làm')}
            <span className="ml-auto text-xs font-medium text-primary group-open:hidden">
              {t('Xem')}
            </span>
            <span className="ml-auto hidden text-xs font-medium text-primary group-open:inline">
              {t('Thu gọn')}
            </span>
          </summary>
          <p className="mt-2 text-sm leading-relaxed wrap-break-word whitespace-pre-line text-foreground">
            {question.explanation}
          </p>
        </details>
      )}

      {/* "Giải thích bằng AI" là bài viết sẵn dùng chung, trợ giảng là hỏi đáp riêng của học viên */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 empty:hidden">
        {choice && can(PERMISSION.AI_EXPLANATION_VIEW) && (
          <AiExplanationPanel attemptId={attemptId} question={question} blanks={blanks} />
        )}
        <AskTutorButton
          attemptId={attemptId}
          examQuestionId={question.examQuestionId}
          number={question.number}
        />
      </div>
    </article>
  );
}

function ChoiceReview({ question }: { question: ReviewQuestion }) {
  const { t } = useTranslation();
  return (
    <div className="mt-4 space-y-2">
      <ul
        aria-label={t('Phương án câu {{number}}', { number: question.number })}
        className="grid gap-2"
      >
        {question.options.map((option) => {
          const chosen = question.selectedOptionId === option.id;
          const wrongChoice = chosen && !option.isCorrect;
          return (
            <li
              key={option.id}
              className={cn(
                'flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm',
                option.isCorrect
                  ? 'border-skill-listening/50 bg-success-soft text-foreground'
                  : wrongChoice
                    ? 'border-destructive/30 bg-danger-soft text-foreground'
                    : 'border-border bg-card text-foreground',
              )}
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  option.isCorrect
                    ? 'bg-skill-listening text-white dark:bg-success'
                    : wrongChoice
                      ? 'bg-destructive text-white'
                      : 'bg-background text-muted-foreground',
                )}
              >
                {option.label}
              </span>
              <span className="min-w-0 flex-1 pt-1 wrap-break-word">{option.content}</span>
              <span className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                {option.isCorrect && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                    <Check className="size-3.5" />
                    {t('Đáp án đúng')}
                  </span>
                )}
                {chosen && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 text-xs font-semibold',
                      wrongChoice ? 'text-destructive' : 'text-success',
                    )}
                  >
                    {wrongChoice && <X className="size-3.5" />}
                    {t('Bạn chọn')}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {question.outcome === 'SKIPPED' && (
        <p className="text-xs text-subtle">{t('Bạn chưa chọn đáp án cho câu này.')}</p>
      )}
    </div>
  );
}

function WritingReview({ question }: { question: ReviewQuestion }) {
  const { t } = useTranslation();
  const text = question.textAnswer?.trim();
  return (
    <Note
      icon={<NotebookPen className="size-4" />}
      title={t('Bài làm của bạn')}
      tone="bg-card ring-1 ring-border text-foreground"
      aside={text ? t('{{words}} từ', { words: countWords(text) }) : undefined}
    >
      {text ? (
        <p className="wrap-break-word whitespace-pre-line">{question.textAnswer}</p>
      ) : (
        <p className="text-subtle italic">{t('Bạn chưa viết bài cho câu này.')}</p>
      )}
      {!text && (
        <p className="mt-2 text-xs text-subtle">
          {t('Câu bỏ trống được tính 0 điểm, không cần AI chấm.')}
        </p>
      )}
    </Note>
  );
}

function SpeakingReview({ question }: { question: ReviewQuestion }) {
  const { t } = useTranslation();
  // Bài nói đã tự xóa khi hết thời hạn lưu (D19): vẫn là câu đã trả lời, điểm và transcript còn giữ
  if (question.recordingDeletedAt) {
    return (
      <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-skill-speaking-soft px-4 py-3 text-sm text-foreground">
        <MicOff className="mt-0.5 size-4 shrink-0" />
        <span>
          {t(
            'Bản ghi âm đã tự xóa ngày {{value}} do hết thời hạn lưu giọng nói (bảo vệ dữ liệu cá nhân). Điểm, nhận xét và nội dung AI nghe được vẫn giữ nguyên.',
            { value: new Date(question.recordingDeletedAt).toLocaleDateString(currentLocale()) },
          )}
        </span>
      </p>
    );
  }
  if (!question.recordingUrl) {
    return (
      <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-surface-low px-4 py-3 text-sm text-muted-foreground">
        <Mic className="mt-0.5 size-4 shrink-0" />
        <span>
          {t('Câu này chưa có bài nói nên được tính 0 điểm, không cần AI chấm.')}
          {question.responseSeconds !== null &&
            ` ${t('Thi thật: chuẩn bị {{prepSeconds}} giây, trả lời {{responseSeconds}} giây.', { prepSeconds: question.prepSeconds ?? 0, responseSeconds: question.responseSeconds })}`}
        </span>
      </p>
    );
  }
  return (
    <section className="mt-4 space-y-3 rounded-2xl bg-skill-speaking-soft px-4 py-3 text-sm text-foreground">
      <h3 className="flex items-center gap-2 font-semibold">
        <Mic className="size-4" />
        {t('Bài nói của bạn')}
      </h3>
      <MediaAudio url={question.recordingUrl} />
      {/* Bài nộp trước khi có chấm Speaking (chưa có phiếu chấm) */}
      {question.outcome === 'PENDING' && !question.assessment && (
        <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs font-semibold text-on-warning-soft">
          {t('Bài nói đang chờ AI chấm theo tiêu chí; điểm sẽ hiện ở đây khi chấm xong.')}
        </p>
      )}
    </section>
  );
}

function Note({
  icon,
  title,
  tone,
  aside,
  children,
}: {
  icon: ReactNode;
  title: string;
  tone: string;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('mt-4 rounded-2xl px-4 py-3 text-sm leading-relaxed', tone)}>
      <h3 className="mb-2 flex items-center gap-2 font-semibold">
        {icon}
        {title}
        {aside && (
          <span className="ml-auto text-xs font-medium text-subtle tabular-nums">{aside}</span>
        )}
      </h3>
      {children}
    </section>
  );
}

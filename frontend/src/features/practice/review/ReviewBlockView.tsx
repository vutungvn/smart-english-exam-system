import { FileText, MessagesSquare } from 'lucide-react';
import type { ReviewBlock, ReviewQuestion, Skill } from '@/api/generated';
import { QuestionMedia } from '@/components/QuestionMedia';
import { blankNumbers, fillBlankNumbers, isTextCompletion } from '@/features/question-bank/blanks';
import { PassageView, TranscriptView } from '@/features/question-bank/components/GroupContent';
import { cn } from '@/lib/utils';
import { ReviewQuestionCard } from './ReviewQuestionCard';
import { useTranslation } from '@/i18n';

interface ReviewBlockViewProps {
  attemptId: string;
  block: ReviewBlock;
  /** Câu còn hiện sau khi lọc (nhóm vẫn giữ nội dung dùng chung) */
  questions: ReviewQuestion[];
  skill: Skill;
  part: number;
}

/**
 * Giống bố cục lúc làm bài: nhóm câu có nội dung dùng chung bên trái (dính khi cuộn), các câu bên
 * phải. Màn xem lại có thêm lời thoại Listening (lúc làm bài bị ẩn).
 */
export function ReviewBlockView({
  attemptId,
  block,
  questions,
  skill,
  part,
}: ReviewBlockViewProps) {
  const { t } = useTranslation();
  // Part 6: tính từ block.questions (đủ câu), không từ `questions` đã lọc, nếu không [n] lệch số
  const blanks =
    block.group && isTextCompletion(skill, part) ? blankNumbers(block.questions) : undefined;

  const cards = questions.map((question) => (
    <ReviewQuestionCard
      key={question.examQuestionId}
      attemptId={attemptId}
      question={
        blanks
          ? {
              ...question,
              content: fillBlankNumbers(question.content, blanks),
              explanation: question.explanation && fillBlankNumbers(question.explanation, blanks),
            }
          : question
      }
      blanks={blanks}
    />
  ));
  const group = block.group;
  if (!group) return <div className="space-y-4">{cards}</div>;

  const first = block.questions[0]?.number;
  const last = block.questions.at(-1)?.number;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section
        aria-label={t('Nội dung dùng chung')}
        className={cn(
          'space-y-4 surface-card p-5 sm:p-6',
          'lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto',
        )}
      >
        <p className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-brand">
          <FileText className="size-4" />
          {t('{{value}} dùng chung nội dung sau', {
            value:
              first === last
                ? t('Câu {{first}}', { first })
                : t('Câu {{first}}–{{last}}', { first, last }),
          })}
        </p>
        {group.audioUrl && (
          <QuestionMedia kind="audio" url={group.audioUrl} label={t('Âm thanh')} />
        )}
        {group.imageUrl && <QuestionMedia kind="image" url={group.imageUrl} openable={false} />}
        {group.passage && (
          <div className="rounded-2xl bg-surface-low p-4 sm:p-5">
            <PassageView text={group.passage} blanks={blanks} />
          </div>
        )}
        {group.transcript && (
          <details open className="group rounded-2xl bg-surface-low p-4 sm:p-5">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground select-none [&::-webkit-details-marker]:hidden">
              <MessagesSquare className="size-4 text-primary" />
              {t('Lời thoại (transcript)')}
              <span className="ml-auto text-xs font-medium text-primary group-open:hidden">
                {t('Xem')}
              </span>
              <span className="ml-auto hidden text-xs font-medium text-primary group-open:inline">
                {t('Thu gọn')}
              </span>
            </summary>
            <TranscriptView text={group.transcript} className="mt-3" />
          </details>
        )}
      </section>
      <div className="space-y-4">{cards}</div>
    </div>
  );
}

import { Bookmark, BookmarkCheck, Mic } from 'lucide-react';
import type { PaperQuestion, Skill } from '@/api/generated';
import { QuestionMedia } from '@/components/QuestionMedia';
import { BlankDirection } from '@/features/question-bank/components/GroupContent';
import { LISTENING_PART_2_DIRECTION } from '@/features/question-bank/toeic';
import { cn } from '@/lib/utils';
import { countWords } from '../practice-meta';
import { AttemptAudio } from './AttemptAudio';
import type { AnswerPatch, LocalAnswer } from './use-answer-sync';
import { useTranslation } from '@/i18n';

interface QuestionCardProps {
  question: PaperQuestion;
  skill: Skill;
  part: number;
  /** Reading Part 6: thứ tự chỗ trống → số câu của đề */
  blanks?: Map<number, number>;
  answer: LocalAnswer | undefined;
  onChange: (patch: AnswerPatch, typing?: boolean) => void;
  /** Câu đang được chọn ở bảng câu hỏi */
  active: boolean;
}

/** Một câu trong đề: trắc nghiệm hoặc bài viết (Writing); Speaking làm ở SpeakingSection */
export function QuestionCard({
  question,
  skill,
  part,
  blanks,
  answer,
  onChange,
  active,
}: QuestionCardProps) {
  const { t } = useTranslation();
  const flagged = answer?.isFlagged ?? false;
  // Listening Part 1, 2: đề thật chỉ đọc phương án qua audio, không in chữ
  const hideOptionText = skill === 'LISTENING' && part <= 2;
  // Part 2: câu hỏi cũng chỉ đọc qua audio. Đề nhập sẵn câu hỏi thật thì trang xem lại mới hiện
  const hideContent = skill === 'LISTENING' && part === 2;

  return (
    <article
      id={`q-${question.examQuestionId}`}
      aria-label={t('Câu {{number}}', { number: question.number })}
      className={cn(
        'surface-card scroll-mt-40 p-4 transition-shadow sm:p-6',
        active && 'ring-2 ring-primary/35',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            'flex h-9 min-w-9 shrink-0 items-center justify-center rounded-xl px-1.5 font-semibold tabular-nums',
            active ? 'bg-primary text-white' : 'bg-accent text-foreground',
          )}
        >
          {question.number}
        </span>
        <button
          type="button"
          aria-pressed={flagged}
          onClick={() => onChange({ isFlagged: !flagged })}
          className={cn(
            'inline-flex h-11 items-center gap-1.5 rounded-xl sm:h-9 px-3 text-xs font-semibold transition-colors',
            flagged
              ? 'bg-warning-soft text-on-warning-soft'
              : 'bg-surface-low text-muted-foreground hover:bg-warning-soft hover:text-on-warning-soft',
          )}
        >
          {flagged ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
          {flagged ? t('Đã đánh dấu') : t('Đánh dấu')}
        </button>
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
          {question.audioUrl && (
            <AttemptAudio audioId={question.examQuestionId} url={question.audioUrl} />
          )}
        </div>
      )}

      <p className="mt-4 text-base leading-relaxed wrap-break-word whitespace-pre-line text-foreground">
        {hideContent ? (
          LISTENING_PART_2_DIRECTION
        ) : blanks ? (
          <BlankDirection content={question.content} blanks={blanks} />
        ) : (
          question.content
        )}
      </p>

      {question.type === 'WRITTEN_RESPONSE' ? (
        <WritingAnswer
          value={answer?.textAnswer ?? ''}
          onChange={(text) => onChange({ textAnswer: text }, true)}
        />
      ) : question.type === 'SPOKEN_RESPONSE' ? (
        <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-skill-speaking-soft px-4 py-3 text-sm text-skill-speaking-ink">
          <Mic className="mt-0.5 size-4 shrink-0" />
          {t('Câu Speaking làm ở phần ghi âm của Part Speaking.')}
        </p>
      ) : (
        <div
          role="radiogroup"
          aria-label={t('Phương án câu {{number}}', { number: question.number })}
          className={cn('mt-4 gap-2.5 sm:gap-3', hideOptionText ? 'flex flex-wrap' : 'grid')}
        >
          {question.options.map((option) => {
            const selected = answer?.selectedOptionId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={
                  hideOptionText ? t('Phương án {{label}}', { label: option.label }) : undefined
                }
                // Bấm lại phương án đang chọn thì bỏ chọn
                onClick={() => onChange({ selectedOptionId: selected ? null : option.id })}
                className={cn(
                  'flex items-center gap-3.5 rounded-xl text-left text-base transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  hideOptionText ? 'size-14 justify-center p-0' : 'min-h-13 px-4 py-2.5',
                  selected
                    ? 'bg-accent font-medium text-brand-deep ring-2 ring-primary'
                    : 'bg-surface-low text-foreground hover:bg-accent',
                )}
              >
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                    selected ? 'bg-primary text-white' : 'bg-card text-foreground',
                  )}
                >
                  {option.label}
                </span>
                {!hideOptionText && (
                  <span className="min-w-0 flex-1 wrap-break-word">{option.content}</span>
                )}
              </button>
            );
          })}
          {hideOptionText && (
            <p className="w-full text-xs text-subtle">
              {t('Nghe audio và chọn phương án (đề không in chữ).')}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

function WritingAnswer({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const { t } = useTranslation();
  const words = countWords(value);
  return (
    <div className="mt-4">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        rows={10}
        maxLength={10000}
        placeholder={t('Viết câu trả lời của bạn…')}
        aria-label={t('Câu trả lời')}
        className="w-full resize-y rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-relaxed outline-none focus:border-primary focus:ring-3 focus:ring-primary/20"
      />
      <p className="mt-1.5 flex justify-between text-xs text-subtle">
        <span>{t('Tự lưu khi ngừng gõ · không có kiểm tra chính tả như thi thật')}</span>
        <span className="font-semibold text-muted-foreground tabular-nums">
          {t('{{words}} từ', { words })}
        </span>
      </p>
    </div>
  );
}

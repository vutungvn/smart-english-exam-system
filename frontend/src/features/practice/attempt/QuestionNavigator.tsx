import { useEffect, useRef } from 'react';
import type { PaperSection } from '@/api/generated';
import { cn } from '@/lib/utils';
import { isAnswered } from './attempt-progress';
import type { LocalAnswer } from './use-answer-sync';
import { msg, useTranslation } from '@/i18n';

interface QuestionNavigatorProps {
  sections: PaperSection[];
  /** Part đang làm: bảng tự cuộn tới Part này */
  currentIndex: number;
  answers: Record<string, LocalAnswer>;
  /** Câu Speaking đã ghi âm */
  recorded?: ReadonlySet<string>;
  activeId?: string;
  onJump: (sectionIndex: number, examQuestionId: string) => void;
  className?: string;
}

/** Bảng số câu theo Part: đã làm (xanh), đánh dấu (viền cam), câu đang xem (vòng sáng) */
export function QuestionNavigator({
  sections,
  currentIndex,
  answers,
  recorded,
  activeId,
  onJump,
  className,
}: QuestionNavigatorProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLDivElement>(null);

  // Chỉ cuộn bên trong bảng (không dùng scrollIntoView vì sẽ kéo theo cả trang)
  useEffect(() => {
    const list = listRef.current;
    if (list && currentRef.current) list.scrollTop = currentRef.current.offsetTop;
  }, [currentIndex]);

  return (
    <div ref={listRef} className={cn('relative space-y-4', className)}>
      {sections.map((section, sectionIndex) => (
        <div key={section.id} ref={sectionIndex === currentIndex ? currentRef : undefined}>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">
            {section.skill.charAt(0) + section.skill.slice(1).toLowerCase()} · Part {section.part}
          </p>
          <div className="grid grid-cols-6 gap-2 p-1 lg:gap-1.5">
            {section.blocks.flatMap((block) =>
              block.questions.map((question) => {
                const answer = answers[question.examQuestionId];
                const done = isAnswered(question, answer, recorded);
                const flagged = answer?.isFlagged ?? false;
                return (
                  <button
                    key={question.examQuestionId}
                    type="button"
                    onClick={() => onJump(sectionIndex, question.examQuestionId)}
                    aria-label={t('Câu {{number}}{{value}}{{value2}}', {
                      number: question.number,
                      value: done ? t(', đã làm') : '',
                      value2: flagged ? t(', đã đánh dấu') : '',
                    })}
                    className={cn(
                      'relative flex h-11 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums lg:h-9 transition-colors',
                      done
                        ? 'border-primary bg-primary text-white'
                        : flagged
                          ? 'border-transparent bg-warning-soft text-on-warning-soft'
                          : 'border-border bg-card text-foreground hover:bg-surface-low',
                      flagged && 'ring-2 ring-warning',
                      activeId === question.examQuestionId &&
                        'outline-2 outline-offset-2 outline-navy',
                    )}
                  >
                    {question.number}
                    {flagged && (
                      <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-warning ring-2 ring-card" />
                    )}
                  </button>
                );
              }),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

const LEGEND = [
  { label: msg('Đã làm'), swatch: 'bg-primary' },
  { label: msg('Đánh dấu'), swatch: 'bg-warning-soft ring-2 ring-warning' },
  { label: msg('Chưa làm'), swatch: 'border border-border bg-card' },
];

/** Chú thích màu; để ngoài bảng số câu nên luôn thấy khi cuộn */
export function NavigatorLegend() {
  const { t } = useTranslation();
  return (
    <ul className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
      {LEGEND.map(({ label, swatch }) => (
        <li key={String(label)} className="flex items-center gap-1.5">
          <span aria-hidden className={cn('size-3.5 rounded', swatch)} />
          {t(label)}
        </li>
      ))}
    </ul>
  );
}

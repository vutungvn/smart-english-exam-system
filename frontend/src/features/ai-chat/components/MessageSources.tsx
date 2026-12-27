import { useId, useState } from 'react';
import { BookOpen, ChevronDown, FileQuestion } from 'lucide-react';
import { Link } from 'react-router';
import type { ChatSource } from '@/api/generated';
import { reviewQuestionPath } from '@/features/practice/practice-meta';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n';

const rowClass = 'flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs';

/** Tài liệu AI đã dùng: ghi chú mở ngay trong khung, lời giải thích dẫn về câu ở trang xem lại */
export function MessageSources({
  sources,
  onOpenNote,
  onLeave,
}: {
  sources: ChatSource[];
  onOpenNote: (id: string) => void;
  /** Chuyển trang: bản toàn màn hình trên điện thoại cần đóng lại */
  onLeave?: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const listId = useId();
  return (
    <div className="mt-2 border-t border-border pt-1.5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-8 items-center gap-1 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        {t('Nguồn ({{sourcesCount}})', { sourcesCount: sources.length })}
        <ChevronDown
          aria-hidden
          className={cn('size-3.5 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <ul id={listId} className="mt-0.5">
          {sources.map((source) => (
            <li key={source.id}>
              <SourceRow source={source} onOpenNote={onOpenNote} onLeave={onLeave} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SourceRow({
  source,
  onOpenNote,
  onLeave,
}: {
  source: ChatSource;
  onOpenNote: (id: string) => void;
  onLeave?: () => void;
}) {
  const { t } = useTranslation();
  const Icon = source.source === 'NOTE' ? BookOpen : FileQuestion;
  const content = (
    <>
      <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 wrap-anywhere">{source.title}</span>
    </>
  );
  const linkClass = cn(rowClass, 'font-medium text-brand hover:bg-accent');
  if (source.available && source.source === 'NOTE') {
    return (
      <button type="button" onClick={() => onOpenNote(source.id)} className={linkClass}>
        {content}
      </button>
    );
  }
  if (source.available && source.attemptId && source.examQuestionId) {
    return (
      <Link
        to={reviewQuestionPath(source.attemptId, source.examQuestionId)}
        onClick={onLeave}
        className={linkClass}
      >
        {content}
      </Link>
    );
  }
  return (
    <p className={cn(rowClass, 'text-subtle')}>
      {content}
      <span className="shrink-0 italic">{t('Không còn')}</span>
    </p>
  );
}

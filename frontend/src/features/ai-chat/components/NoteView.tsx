import { ArrowLeft, LoaderCircle } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useGetChatNoteSourceQuery } from '@/api/generated';
import { ErrorState } from '@/features/question-bank/components/ListStates';
import { ChatMarkdown } from './ChatMarkdown';
import { useTranslation } from '@/i18n';

/** Nội dung một ghi chú, phủ lên phần tin nhắn; đóng lại thì về đúng chỗ đang đọc */
export function NoteView({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { data, error, refetch } = useGetChatNoteSourceQuery(id, {
    refetchOnMountOrArgChange: true,
  });
  const note = data?.data;
  return (
    <section
      aria-label={t('Ghi chú tham khảo')}
      data-escape-layer // ChatPanel nhường phím Esc cho lớp này
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        onClose();
      }}
      className="absolute inset-0 z-10 flex flex-col bg-card"
    >
      <button
        type="button"
        autoFocus
        onClick={onClose}
        className="flex min-h-11 shrink-0 items-center gap-2 border-b px-4 text-sm font-semibold text-brand hover:bg-accent"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('Quay lại hội thoại')}
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 text-sm scrollbar-thin">
        {note ? (
          <>
            <h3 className="mb-3 text-base font-bold text-foreground">{note.title}</h3>
            <ChatMarkdown text={note.content} />
          </>
        ) : error ? (
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        ) : (
          <LoaderCircle
            role="status"
            aria-label={t('Đang tải ghi chú')}
            className="mx-auto mt-10 size-6 animate-spin text-primary"
          />
        )}
      </div>
    </section>
  );
}

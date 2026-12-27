import { memo, useEffect, useState, type ReactNode } from 'react';
import { Bot, Check, CircleAlert, Copy, LoaderCircle, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import type { ChatMessageItem } from '@/api/generated';
import type { OutgoingMessage } from '@/store/slice/ai-chat-slice';
import { plainText } from '../chat-meta';
import { ChatMarkdown } from './ChatMarkdown';
import { MessageSources } from './MessageSources';
import { useTranslation } from '@/i18n';

const actionClass =
  'inline-flex min-h-8 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50';

function UserBubble({ children }: { children: ReactNode }) {
  return (
    <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap text-white">
      {children}
    </div>
  );
}

/** Tin vừa bấm gửi, chưa có trong danh sách của máy chủ */
export function OutgoingBubble({
  message,
  onResend,
  onEdit,
}: {
  message: OutgoingMessage;
  onResend: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <UserBubble>{message.content}</UserBubble>
      {message.state === 'sending' ? (
        <p className="mt-1 text-right text-xs text-subtle">{t('Đang gửi…')}</p>
      ) : (
        <div
          role="alert"
          className="mt-1 flex flex-wrap items-center justify-end gap-x-2 text-xs text-destructive"
        >
          <span className="inline-flex items-center gap-1">
            <CircleAlert aria-hidden className="size-3.5" />
            {t('Chưa gửi được, kiểm tra kết nối mạng')}
          </span>
          <button type="button" onClick={onResend} className={actionClass}>
            <RotateCw aria-hidden className="size-3.5" />
            {t('Gửi lại')}
          </button>
          <button type="button" onClick={onEdit} className={actionClass}>
            {t('Sửa tin')}
          </button>
        </div>
      )}
    </div>
  );
}

interface MessageBubbleProps {
  message: ChatMessageItem;
  /** Có thì hiện nút "Thử lại" (chỉ câu trả lời lỗi cuối cùng) */
  onRetry?: (messageId: string) => Promise<void>;
  onOpenNote: (id: string) => void;
  onLeave?: () => void;
}

export const MessageBubble = memo(function MessageBubble({
  message,
  onRetry,
  onOpenNote,
  onLeave,
}: MessageBubbleProps) {
  const { t } = useTranslation();
  if (message.role === 'USER') return <UserBubble>{message.content}</UserBubble>;
  const { id, status, content, sources } = message;
  const streaming = status === 'STREAMING';
  return (
    <div className="flex items-start gap-2">
      <span
        aria-hidden
        className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-skill-speaking-soft text-skill-speaking"
      >
        <Bot className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="w-fit max-w-full rounded-2xl rounded-tl-sm bg-surface-low px-3.5 py-2.5 text-sm text-foreground ring-1 ring-border/60">
          <span className="sr-only">{t('Trợ giảng:')} </span>
          {content && <ChatMarkdown text={content} />}
          {streaming && !content && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />
              {t('Đang suy nghĩ…')}
            </p>
          )}
          {status === 'STOPPED' && !content && (
            <p className="text-muted-foreground">{t('Bạn đã dừng trước khi có câu trả lời.')}</p>
          )}
          {status === 'FAILED' && (
            <p className="flex items-start gap-2 text-destructive">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t('Trợ giảng chưa trả lời được. Câu này không tính lượt.')}
            </p>
          )}
          {!streaming && content && sources.length > 0 && (
            <MessageSources sources={sources} onOpenNote={onOpenNote} onLeave={onLeave} />
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-subtle">
          {status === 'STOPPED' && content && <span className="italic">{t('Đã dừng')}</span>}
          {status === 'INCOMPLETE' && <span className="italic">{t('Chưa hoàn chỉnh')}</span>}
          {!streaming && content && <CopyButton text={content} />}
          {status === 'FAILED' && onRetry && <RetryButton onRetry={() => onRetry(id)} />}
        </div>
      </div>
    </div>
  );
});

function CopyButton({ text }: { text: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plainText(text));
      setCopied(true);
    } catch {
      toast.error(t('Trình duyệt không cho sao chép'));
    }
  };
  const Icon = copied ? Check : Copy;
  return (
    <button type="button" onClick={() => void copy()} className={actionClass}>
      <Icon aria-hidden className="size-3.5" />
      <span aria-live="polite">{copied ? t('Đã sao chép') : t('Sao chép')}</span>
    </button>
  );
}

function RetryButton({ onRetry }: { onRetry: () => Promise<void> }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void onRetry().finally(() => setBusy(false));
      }}
      className={actionClass}
    >
      <RotateCw aria-hidden className="size-3.5" />
      {t('Thử lại')}
    </button>
  );
}

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { SendHorizontal, Square, TriangleAlert, X } from 'lucide-react';
import type { AiQuota } from '@/api/generated';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { draftChanged, noticeDismissed, selectAiChat } from '@/store/slice/ai-chat-slice';
import { MAX_MESSAGE_LENGTH, quotaText } from '../chat-meta';
import { useTranslation } from '@/i18n';

const COUNTER_FROM = 800;

interface ChatComposerProps {
  /** Khóa giữ chữ gõ dở: mã hội thoại, hoặc NEW_CHAT */
  draftKey: string;
  quota: AiQuota | undefined;
  /** Đang gửi hoặc đang trả lời: chưa gửi tiếp được, vẫn gõ sẵn được */
  busy: boolean;
  /** Có thì nút gửi đổi thành nút dừng */
  onStop?: () => void;
  onSend: (content: string) => void;
  /** Hội thoại đang có câu trả lời dở, khi bị từ chối vì chỉ trả lời một câu mỗi lúc */
  onOpenActive?: () => void;
}

export function ChatComposer({
  draftKey,
  quota,
  busy,
  onStop,
  onSend,
  onOpenActive,
}: ChatComposerProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { drafts, notices } = useAppSelector(selectAiChat);
  const text = drafts[draftKey] ?? '';
  const notice = notices[draftKey];
  const input = useRef<HTMLTextAreaElement>(null);
  const exhausted = quota !== undefined && quota.remaining <= 0;
  const content = text.trim();
  const canSend = !busy && !exhausted && content.length > 0 && content.length <= MAX_MESSAGE_LENGTH;

  // Mở khung là gõ được ngay; màn cảm ứng thì không, vì bàn phím bật lên che mất gợi ý
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus();
  }, []);

  const submit = () => {
    if (!canSend) return;
    dispatch(draftChanged({ key: draftKey, text: '' }));
    onSend(content);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // isComposing: Enter để chốt chữ của bộ gõ, không phải để gửi
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  return (
    <div className="shrink-0 border-t bg-card px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
      {notice && (
        <div
          role="alert"
          className="mb-2 flex items-start gap-2 rounded-xl bg-warning-soft px-3 py-2 text-xs text-on-warning-soft"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <p className="min-w-0 flex-1">
            {notice.message}
            {notice.code === 'CHAT_REPLY_IN_PROGRESS' && onOpenActive && (
              <button
                type="button"
                onClick={onOpenActive}
                className="ml-1.5 font-semibold underline underline-offset-2"
              >
                {t('Mở hội thoại đó')}
              </button>
            )}
          </p>
          <button
            type="button"
            aria-label={t('Đóng thông báo')}
            onClick={() => dispatch(noticeDismissed(draftKey))}
            className="-m-1 rounded p-1 hover:bg-warning/20"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </div>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="flex items-end gap-2"
      >
        <textarea
          ref={input}
          value={text}
          rows={1}
          disabled={exhausted}
          maxLength={MAX_MESSAGE_LENGTH}
          aria-label={t('Câu hỏi cho trợ giảng')}
          placeholder={
            exhausted ? t('Bạn đã dùng hết lượt hôm nay') : t('Hỏi về tiếng Anh, TOEIC…')
          }
          onChange={(event) => dispatch(draftChanged({ key: draftKey, text: event.target.value }))}
          onKeyDown={onKeyDown}
          // text-base trên điện thoại: chữ nhỏ hơn 16px thì iOS tự phóng to trang khi bấm vào
          className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-2xl border bg-surface-low px-3.5 py-2.5 text-base outline-none scrollbar-thin placeholder:text-subtle focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
        />
        {onStop ? (
          <button
            type="button"
            onClick={onStop}
            aria-label={t('Dừng trả lời')}
            title={t('Dừng trả lời')}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-navy text-white hover:bg-navy-surface focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none"
          >
            <Square aria-hidden className="size-4 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label={t('Gửi')}
            title={t('Gửi (Enter)')}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-white hover:bg-brand focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none disabled:opacity-40"
          >
            <SendHorizontal aria-hidden className="size-5" />
          </button>
        )}
      </form>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 text-[11px] text-subtle">
        <span className={cn('tabular-nums', exhausted && 'font-semibold text-on-warning-soft')}>
          {quota && quotaText(quota)}
        </span>
        {text.length >= COUNTER_FROM ? (
          <span
            className={cn(
              'tabular-nums',
              text.length >= MAX_MESSAGE_LENGTH && 'font-semibold text-destructive',
            )}
          >
            {t('{{textCount}}/{{maxMessageLength}} ký tự', {
              textCount: text.length,
              maxMessageLength: MAX_MESSAGE_LENGTH,
            })}
          </span>
        ) : (
          <span>{t('AI có thể sai, hãy đối chiếu với đáp án')}</span>
        )}
      </div>
    </div>
  );
}

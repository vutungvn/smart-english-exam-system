import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  History,
  LoaderCircle,
  Maximize2,
  SquarePen,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useNavigate } from 'react-router';
import { useGetChatConversationQuery, useGetChatStatusQuery } from '@/api/generated';
import { ErrorState } from '@/features/question-bank/components/ListStates';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { conversationSelected, panelClosed, selectAiChat } from '@/store/slice/ai-chat-slice';
import { askAboutQuestion } from '../chat-actions';
import { assistantPath, NEW_CHAT_TITLE } from '../chat-meta';
import { ChatListener } from '../ChatListener';
import { useVisualViewport } from '../use-visual-viewport';
import { ConversationList } from './ConversationList';
import { ConversationView } from './ConversationView';
import { SampleBadge } from './SampleBadge';
import { useTranslation } from '@/i18n';

/**
 * Khung chat nổi, giữ nguyên khi chuyển trang. Máy tính: ở góc màn hình, vẫn dùng được trang phía sau.
 * Điện thoại: toàn màn hình. Radix lo focus (đóng thì về nút đã bấm) và Esc
 */
export function ChatPanel() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { conversationId, opening, openError } = useAppSelector(selectAiChat);
  const desktop = useMediaQuery('(min-width: 640px)');
  const viewport = useVisualViewport(!desktop);
  const content = useRef<HTMLDivElement>(null);
  // Nút đã mở khung (robot hoặc "Hỏi trợ giảng" của câu gần nhất): đóng khung thì focus về đó
  const opener = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (!content.current?.contains(document.activeElement)) opener.current = document.activeElement;
  }, [opening?.requestId]);
  const [browsing, setBrowsing] = useState(false);
  const { data } = useGetChatConversationQuery(conversationId ?? '', { skip: !conversationId });
  const simulated = useGetChatStatusQuery().data?.data.simulated;

  // Bấm "Hỏi trợ giảng" ở một câu khi đang xem danh sách: chuyển thẳng tới câu đó
  if (browsing && (opening || openError)) setBrowsing(false);

  const close = useCallback(() => dispatch(panelClosed()), [dispatch]);
  const select = useCallback(
    (id: string | null) => {
      dispatch(conversationSelected(id));
      setBrowsing(false);
    },
    [dispatch],
  );

  const target = opening ?? openError?.target;
  const title = browsing
    ? t('Hội thoại cũ')
    : target
      ? t('Câu {{number}}', { number: target.number })
      : conversationId
        ? (data?.data.title ?? t(NEW_CHAT_TITLE))
        : t(NEW_CHAT_TITLE);

  return (
    <Dialog.Root open modal={!desktop} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Content
          ref={content}
          aria-describedby={undefined}
          style={viewport ? { top: viewport.top, height: viewport.height } : undefined}
          onOpenAutoFocus={(event) => {
            // Ô nhập tự nhận focus trên máy tính; màn cảm ứng thì chỉ focus khung, không bật bàn phím
            event.preventDefault();
            if (!content.current?.contains(document.activeElement)) content.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current instanceof HTMLElement)
              opener.current.focus({ preventScroll: true });
          }}
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            // Đang thao tác ở trang phía sau thì không đóng chat; đang đọc ghi chú thì chỉ đóng ghi chú
            const inside = content.current?.contains(document.activeElement);
            const reading = content.current?.querySelector('[data-escape-layer]');
            if (!inside || reading) event.preventDefault();
          }}
          className={cn(
            'fixed z-40 flex flex-col overflow-hidden bg-card outline-none motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in motion-safe:slide-in-from-bottom-4',
            desktop
              ? 'right-6 bottom-6 h-[min(40rem,calc(100dvh-7.5rem))] w-100 rounded-3xl border shadow-2xl shadow-navy/20'
              : 'inset-x-0 top-0 h-dvh',
          )}
        >
          <ChatListener />
          <header className="flex shrink-0 items-center gap-1 border-b px-2 py-1.5">
            {browsing ? (
              <HeaderButton
                icon={ArrowLeft}
                label={t('Quay lại')}
                onClick={() => setBrowsing(false)}
              />
            ) : (
              <HeaderButton
                icon={History}
                label={t('Hội thoại cũ')}
                onClick={() => setBrowsing(true)}
              />
            )}
            <div className="min-w-0 flex-1 px-1">
              <Dialog.Title className="truncate text-sm font-bold text-foreground">
                <span className="sr-only">{t('Trợ giảng AI:')} </span>
                {title}
              </Dialog.Title>
              {simulated && <SampleBadge />}
            </div>
            <HeaderButton
              icon={SquarePen}
              label={t('Hội thoại mới')}
              onClick={() => select(null)}
            />
            <HeaderButton
              icon={Maximize2}
              label={t('Mở trang trợ giảng')}
              onClick={() => {
                close();
                void navigate(assistantPath(conversationId));
              }}
            />
            <HeaderButton icon={X} label={t('Đóng')} onClick={close} />
          </header>

          {browsing ? (
            <ConversationList
              currentId={conversationId}
              onSelect={select}
              onCurrentDeleted={() => dispatch(conversationSelected(null))}
            />
          ) : opening ? (
            <div role="status" className="grid flex-1 place-items-center">
              <LoaderCircle className="size-6 animate-spin text-primary" />
              <span className="sr-only">
                {t('Đang mở câu {{number}}', { number: opening.number })}
              </span>
            </div>
          ) : openError ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <ErrorState
                message={openError.message}
                onRetry={() => void dispatch(askAboutQuestion(openError.target))}
              />
            </div>
          ) : (
            <ConversationView
              conversationId={conversationId}
              onSelect={select}
              onLeave={desktop ? undefined : close}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function HeaderButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}): ReactNode {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-brand focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none"
    >
      <Icon aria-hidden className="size-4.5" />
    </button>
  );
}

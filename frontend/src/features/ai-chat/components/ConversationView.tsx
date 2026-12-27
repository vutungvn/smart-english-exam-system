import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, LoaderCircle, Lock, WifiOff } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { toApiError } from '@/api/errors';
import {
  useGetChatConversationQuery,
  useGetChatStatusQuery,
  useListChatMessagesQuery,
} from '@/api/generated';
import { AssistantRobot } from '@/app/layouts/student/AssistantRobot';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { reviewQuestionPath } from '@/features/practice/practice-meta';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { messageReturned, NEW_CHAT, selectAiChat } from '@/store/slice/ai-chat-slice';
import { loadOlderMessages, retryReply, sendMessage, stopReply } from '../chat-actions';
import { suggestionsFor } from '../chat-meta';
import { ChatComposer } from './ChatComposer';
import { MessageBubble, OutgoingBubble } from './MessageBubble';
import { NoteView } from './NoteView';
import { useTranslation } from '@/i18n';

/** Chữ tới qua Socket.IO; hỏi lại thưa để không bị kẹt nếu lỡ sự kiện kết thúc, dày hơn khi mất kết nối */
const STREAM_POLL_MS = 6000;
const OFFLINE_POLL_MS = 2500;
/** Đang khóa vì làm bài: hỏi lại để tự mở khi nộp xong */
const LOCK_POLL_MS = 15_000;
const NEAR_BOTTOM_PX = 60;

interface ConversationViewProps {
  /** null: hội thoại mới, tạo khi gửi tin đầu tiên */
  conversationId: string | null;
  /** Chuyển sang hội thoại khác, hoặc hội thoại mới vừa có mã */
  onSelect: (id: string | null) => void;
  /** Bấm liên kết sang trang khác (khung toàn màn hình thì đóng lại) */
  onLeave?: () => void;
}

/** Nội dung một hội thoại, dùng chung cho khung nổi và trang trợ giảng */
export function ConversationView(props: ConversationViewProps) {
  const { data } = useGetChatStatusQuery();
  if (data?.data.lockedByExam) return <LockedState byExam />;
  // Đổi hội thoại thì dựng lại: vị trí cuộn, ghi chú đang mở là của riêng từng hội thoại
  return <Conversation key={props.conversationId ?? NEW_CHAT} {...props} />;
}

function LockedState({ byExam }: { byExam: boolean }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
      <EmptyState
        icon={Lock}
        title={byExam ? t('Trợ giảng tạm khóa khi thi') : t('Hội thoại tạm khóa')}
        description={
          byExam
            ? t(
                'Bạn đang có bài thi tính giờ. Nộp bài xong, trợ giảng tự mở lại và các hội thoại vẫn còn nguyên.',
              )
            : t('Câu này nằm trong bài bạn đang luyện. Nộp bài xong là xem và hỏi tiếp được.')
        }
      />
    </div>
  );
}

function Conversation({ conversationId, onSelect, onLeave }: ConversationViewProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const can = useCan();
  const { outbox, connectionLost } = useAppSelector(selectAiChat);
  const key = conversationId ?? NEW_CHAT;
  const outgoing = outbox[key];
  const status = useGetChatStatusQuery().data?.data;

  const [polling, setPolling] = useState(0);
  const query = { skip: conversationId === null, refetchOnMountOrArgChange: true };
  const detail = useGetChatConversationQuery(conversationId ?? '', {
    ...query,
    pollingInterval: polling === LOCK_POLL_MS ? polling : 0,
  });
  const list = useListChatMessagesQuery(
    { id: conversationId ?? '' },
    {
      ...query,
      pollingInterval: polling,
    },
  );
  const conversation = detail.data?.data ?? null;
  const messages = list.data?.data.items ?? [];
  const last = messages.at(-1);
  const streaming = last?.status === 'STREAMING' ? last : null;
  const failure = detail.error ?? list.error;
  const errorCode = failure ? toApiError(failure).code : null;
  const locked = errorCode === 'CHAT_LOCKED_BY_EXAM' || errorCode === 'CHAT_LOCKED_BY_PRACTICE';

  const nextPolling = locked
    ? LOCK_POLL_MS
    : streaming
      ? connectionLost
        ? OFFLINE_POLL_MS
        : STREAM_POLL_MS
      : 0;
  if (nextPolling !== polling) setPolling(nextPolling);

  const missing = errorCode === 'CHAT_CONVERSATION_NOT_FOUND';
  useEffect(() => {
    if (!missing) return;
    toast.info(t('Hội thoại này không còn'), { id: 'chat-missing' });
    onSelect(null);
  }, [missing, onSelect, t]);

  const [noteId, setNoteId] = useState<string | null>(null);
  // Trình đọc màn hình chỉ được báo lúc bắt đầu và lúc xong, không đọc từng đoạn chữ
  const [sawReply, setSawReply] = useState(false);
  if (streaming && !sawReply) setSawReply(true);
  const announcement = streaming
    ? t('Trợ giảng đang trả lời')
    : sawReply
      ? t('Trợ giảng đã trả lời xong')
      : '';

  const { box, away, onScroll, pin } = useAutoScroll({
    firstId: messages.at(0)?.id,
    ready: !locked && (conversationId === null || !!outgoing || (!!detail.data && !!list.data)),
    // Mọi thứ làm nội dung dài thêm ở cuối
    tail: `${last?.id}:${last?.status}:${last?.content.length}:${outgoing?.clientId}:${outgoing?.state}`,
  });

  const [loadingOlder, setLoadingOlder] = useState(false);
  const loadOlder = async () => {
    if (!conversationId || loadingOlder) return;
    setLoadingOlder(true);
    const loaded = await dispatch(loadOlderMessages(conversationId));
    if (!loaded) toast.error(t('Không tải được tin cũ, vui lòng thử lại'));
    setLoadingOlder(false);
  };

  const retry = useCallback(
    (messageId: string) =>
      conversationId ? dispatch(retryReply(conversationId, messageId)) : Promise.resolve(),
    [conversationId, dispatch],
  );

  const closeNote = () => {
    setNoteId(null);
    box.current?.focus(); // nút vừa bấm biến mất cùng ghi chú: giữ focus trong khung
  };

  if (locked) return <LockedState byExam={errorCode === 'CHAT_LOCKED_BY_EXAM'} />;
  if (conversationId && failure && !missing && (!detail.data || !list.data)) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ErrorState
          message={toApiError(failure).message}
          onRetry={() => {
            void detail.refetch();
            void list.refetch();
          }}
        />
      </div>
    );
  }
  if (conversationId && !outgoing && (!detail.data || !list.data)) {
    return (
      <div role="status" className="grid min-h-0 flex-1 place-items-center">
        <LoaderCircle className="size-6 animate-spin text-primary" />
        <span className="sr-only">{t('Đang tải hội thoại')}</span>
      </div>
    );
  }

  const canAsk = can(PERMISSION.AI_CHAT_CREATE);
  const sending = outgoing?.state === 'sending';
  const send = (content: string, clientId?: string) => {
    pin();
    void dispatch(sendMessage({ conversationId, content, clientId, onCreated: onSelect }));
  };
  const question = conversation?.question;
  const activeId = status?.activeConversationId;
  const empty = messages.length === 0 && !outgoing;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {question && conversation.questionNumber !== null && (
        <Link
          to={reviewQuestionPath(question.attemptId, question.examQuestionId)}
          onClick={onLeave}
          className="flex shrink-0 items-center gap-1 border-b bg-accent/60 px-4 py-2 text-xs font-semibold text-brand hover:bg-accent"
        >
          {t('Đang hỏi về Câu {{questionNumber}}', { questionNumber: conversation.questionNumber })}
          <ArrowUpRight aria-hidden className="size-3.5" />
        </Link>
      )}
      {connectionLost && (
        <p
          role="status"
          className="flex shrink-0 items-center gap-1.5 bg-warning-soft px-4 py-1.5 text-xs font-medium text-on-warning-soft"
        >
          <WifiOff aria-hidden className="size-3.5" />
          {t('Đang kết nối lại…')}
        </p>
      )}

      <div className="relative min-h-0 flex-1">
        <div
          ref={box}
          onScroll={onScroll}
          role="log"
          aria-live="off"
          aria-label={t('Tin nhắn')}
          tabIndex={0}
          className="h-full space-y-4 overflow-y-auto overscroll-contain p-4 [overflow-anchor:none] scrollbar-thin focus-visible:outline-none"
        >
          {list.data?.data.hasMore && (
            <button
              type="button"
              disabled={loadingOlder}
              onClick={() => void loadOlder()}
              className="mx-auto block min-h-9 rounded-full border px-4 text-xs font-semibold text-muted-foreground hover:bg-accent disabled:opacity-60"
            >
              {loadingOlder ? t('Đang tải…') : t('Xem tin cũ hơn')}
            </button>
          )}
          {empty && (
            <div className="flex min-h-full flex-col items-center justify-center py-2 text-center">
              <AssistantRobot className="h-28 w-auto tiny:hidden" />
              <p className="mt-3 font-bold text-foreground">
                {canAsk ? t('Mình giúp gì được cho bạn?') : t('Chưa có tin nhắn nào')}
              </p>
              <p className="mt-1 max-w-72 text-sm text-muted-foreground">
                {!canAsk
                  ? t('Tài khoản của bạn hiện chỉ xem được các hội thoại cũ.')
                  : question
                    ? t('Mình đã xem đề và bài làm của bạn ở câu này.')
                    : t('Hỏi về từ vựng, ngữ pháp hoặc cách làm bài TOEIC.')}
              </p>
              {canAsk && (
                <ul aria-label={t('Câu hỏi gợi ý')} className="mt-4 w-full max-w-sm space-y-2">
                  {suggestionsFor(conversation).map((text) => (
                    <li key={text}>
                      <button
                        type="button"
                        disabled={status?.quota.remaining === 0}
                        onClick={() => send(text)}
                        className="min-h-11 w-full rounded-2xl border bg-card px-4 py-2 text-left text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent disabled:opacity-50"
                      >
                        {text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              onRetry={canAsk && message.id === last?.id ? retry : undefined}
              onOpenNote={setNoteId}
              onLeave={onLeave}
            />
          ))}
          {outgoing && (
            <OutgoingBubble
              message={outgoing}
              onResend={() => send(outgoing.content, outgoing.clientId)}
              onEdit={() => dispatch(messageReturned({ key }))}
            />
          )}
        </div>
        {away && !empty && (
          <button
            type="button"
            onClick={pin}
            className="absolute bottom-3 left-1/2 inline-flex min-h-9 -translate-x-1/2 items-center gap-1.5 rounded-full border bg-card px-3.5 text-xs font-semibold text-foreground shadow-card-hover hover:bg-accent"
          >
            <ArrowDown aria-hidden className="size-3.5" />
            {t('Xuống cuối')}
          </button>
        )}
      </div>

      {canAsk && (
        <ChatComposer
          draftKey={key}
          quota={status?.quota}
          busy={sending || !!streaming || outgoing?.state === 'failed'}
          onStop={
            streaming && conversationId
              ? () => void dispatch(stopReply(conversationId, streaming.id))
              : undefined
          }
          onSend={send}
          onOpenActive={
            activeId && activeId !== conversationId ? () => onSelect(activeId) : undefined
          }
        />
      )}
      {noteId && <NoteView id={noteId} onClose={closeNote} />}
    </div>
  );
}

/**
 * Bám cuối khi có chữ mới. Học viên cuộn lên đọc thì thôi bám (away = true) tới khi về cuối. Thêm tin
 * cũ vào đầu danh sách thì giữ nguyên chỗ đang đọc
 */
function useAutoScroll({
  firstId,
  tail,
  ready,
}: {
  firstId: string | undefined;
  tail: string;
  /** Danh sách đã được dựng (hết màn chờ, không bị khóa) */
  ready: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const previous = useRef<{ firstId: string | undefined; height: number }>({
    firstId: undefined,
    height: 0,
  });
  const [away, setAway] = useState(false);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const before = previous.current;
    if (pinned.current) element.scrollTop = element.scrollHeight;
    else if (before.firstId && before.firstId !== firstId) {
      element.scrollTop += element.scrollHeight - before.height;
    }
    previous.current = { firstId, height: element.scrollHeight };
  }, [firstId, tail]);

  // Bàn phím điện thoại mở, ô nhập cao lên làm khung thấp đi: vẫn phải thấy tin cuối
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (pinned.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ready]);

  const onScroll = useCallback(() => {
    const element = box.current;
    if (!element) return;
    pinned.current =
      element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX;
    setAway(!pinned.current);
  }, []);

  const pin = useCallback(() => {
    pinned.current = true;
    setAway(false);
    const element = box.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, []);

  return { box, away, onScroll, pin };
}

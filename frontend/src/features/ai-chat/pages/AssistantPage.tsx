import { useCallback, useEffect } from 'react';
import { ArrowLeft, SquarePen } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { useGetChatConversationQuery, useGetChatStatusQuery } from '@/api/generated';
import { useAppDispatch } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { conversationSelected, NEW_CHAT } from '@/store/slice/ai-chat-slice';
import { ASSISTANT_PATH, assistantPath, NEW_CHAT_TITLE } from '../chat-meta';
import { ChatListener } from '../ChatListener';
import { ConversationList } from '../components/ConversationList';
import { ConversationView } from '../components/ConversationView';
import { SampleBadge } from '../components/SampleBadge';
import { useTranslation } from '@/i18n';

/**
 * `/app/assistant`, `/app/assistant/:id` (id = "new": hội thoại mới). Máy tính hiện cả danh sách và nội
 * dung; điện thoại hiện từng phần: không có id là danh sách, có id là nội dung
 */
export function AssistantPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const conversationId = id && id !== NEW_CHAT ? id : null;
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { data } = useGetChatConversationQuery(conversationId ?? '', { skip: !conversationId });
  const simulated = useGetChatStatusQuery().data?.data.simulated;

  // Sang trang khác rồi bấm robot thì vào tiếp đúng hội thoại này
  useEffect(() => {
    dispatch(conversationSelected(conversationId));
  }, [conversationId, dispatch]);

  const select = useCallback(
    (next: string | null) => void navigate(assistantPath(next), { replace: id === NEW_CHAT }),
    [navigate, id],
  );

  return (
    <div className="flex h-[calc(100dvh-6rem)] min-h-80 overflow-hidden surface-card lg:h-[calc(100dvh-7rem)]">
      <title>{t('Trợ giảng AI – Smart English Exam')}</title>
      <ChatListener />
      <aside
        aria-label={t('Danh sách hội thoại')}
        className={cn(
          'w-full flex-col lg:flex lg:w-80 lg:shrink-0 lg:border-r',
          id ? 'hidden' : 'flex',
        )}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3">
          <h1 className="text-lg font-bold text-foreground">{t('Trợ giảng AI')}</h1>
          <Link
            to={assistantPath(null)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-semibold text-white hover:bg-brand"
          >
            <SquarePen aria-hidden className="size-4" />
            {t(NEW_CHAT_TITLE)}
          </Link>
        </div>
        <ConversationList
          currentId={conversationId}
          onSelect={select}
          onCurrentDeleted={() => void navigate(ASSISTANT_PATH, { replace: true })}
        />
      </aside>
      <section
        aria-label={t('Nội dung hội thoại')}
        className={cn('min-w-0 flex-1 flex-col lg:flex', id ? 'flex' : 'hidden')}
      >
        <header className="flex min-h-14 shrink-0 items-center gap-2 border-b px-3 lg:px-4">
          <Link
            to={ASSISTANT_PATH}
            aria-label={t('Về danh sách hội thoại')}
            className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-accent lg:hidden"
          >
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
          <h2 className="min-w-0 flex-1 truncate font-bold text-foreground">
            {(conversationId && data?.data.title) || t(NEW_CHAT_TITLE)}
          </h2>
          {simulated && <SampleBadge />}
        </header>
        <ConversationView conversationId={conversationId} onSelect={select} />
      </section>
    </div>
  );
}

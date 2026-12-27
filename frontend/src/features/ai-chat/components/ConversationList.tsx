import { useState, type FormEvent } from 'react';
import { FileQuestion, Lock, MessageCircle, MessagesSquare, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { toApiError } from '@/api/errors';
import {
  useDeleteChatConversationMutation,
  useGetChatStatusQuery,
  useListChatConversationsQuery,
  useRenameChatConversationMutation,
  type ChatConversationItem,
} from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { Button } from '@/components/ui/button';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { timeAgo } from '@/features/notifications/notification-meta';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { useAppDispatch } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { conversationForgotten } from '@/store/slice/ai-chat-slice';
import { MAX_TITLE_LENGTH, NEW_CHAT_TITLE } from '../chat-meta';
import { useTranslation } from '@/i18n';

const PAGE_SIZE = 20;

interface ConversationListProps {
  currentId: string | null;
  onSelect: (id: string) => void;
  /** Vừa xóa hội thoại đang mở */
  onCurrentDeleted: () => void;
}

/** Các hội thoại đã có tin, mới nhất trước; đổi tên, xóa ngay trong danh sách */
export function ConversationList({ currentId, onSelect, onCurrentDeleted }: ConversationListProps) {
  const { t } = useTranslation();
  const [pages, setPages] = useState(1);
  const [renaming, setRenaming] = useState<ChatConversationItem | null>(null);
  const [deleting, setDeleting] = useState<ChatConversationItem | null>(null);
  const status = useGetChatStatusQuery().data?.data;
  if (status?.lockedByExam) {
    return (
      <p className="p-4 text-sm text-muted-foreground">
        {t('Nộp bài thi xong bạn sẽ xem lại được các hội thoại.')}
      </p>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-2 scrollbar-thin">
      {Array.from({ length: pages }, (_, index) => (
        <ConversationPage
          key={index}
          page={index + 1}
          last={index + 1 === pages}
          currentId={currentId}
          onSelect={onSelect}
          onRename={setRenaming}
          onDelete={setDeleting}
          onMore={() => setPages(pages + 1)}
        />
      ))}
      {renaming && <RenameDialog conversation={renaming} onClose={() => setRenaming(null)} />}
      {deleting && (
        <DeleteDialog
          conversation={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            if (deleting.id === currentId) onCurrentDeleted();
          }}
        />
      )}
    </div>
  );
}

function ConversationPage({
  page,
  last,
  currentId,
  onSelect,
  onRename,
  onDelete,
  onMore,
}: {
  page: number;
  last: boolean;
  currentId: string | null;
  onSelect: (id: string) => void;
  onRename: (item: ChatConversationItem) => void;
  onDelete: (item: ChatConversationItem) => void;
  onMore: () => void;
}) {
  const { t } = useTranslation();
  const { data, error, isLoading, refetch } = useListChatConversationsQuery(
    { page, limit: PAGE_SIZE },
    { refetchOnMountOrArgChange: true },
  );
  if (isLoading) {
    return (
      <div role="status" aria-label={t('Đang tải hội thoại')} className="space-y-2 p-1">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-14 animate-pulse rounded-2xl bg-border/50" />
        ))}
      </div>
    );
  }
  if (!data) {
    return <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />;
  }
  if (page === 1 && data.data.length === 0) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title={t('Chưa có hội thoại')}
        description={t('Các câu bạn hỏi trợ giảng sẽ được lưu ở đây.')}
      />
    );
  }
  return (
    <>
      <ul className="space-y-1">
        {data.data.map((item) => (
          <ConversationRow
            key={item.id}
            item={item}
            active={item.id === currentId}
            onSelect={onSelect}
            onRename={onRename}
            onDelete={onDelete}
          />
        ))}
      </ul>
      {last && page < data.meta.totalPages && (
        <button
          type="button"
          onClick={onMore}
          className="mx-auto mt-2 block min-h-10 rounded-full px-4 text-xs font-semibold text-brand hover:bg-accent"
        >
          {t('Tải thêm')}
        </button>
      )}
    </>
  );
}

const iconButtonClass =
  'grid size-9 shrink-0 place-items-center rounded-lg text-subtle hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none';

function ConversationRow({
  item,
  active,
  onSelect,
  onRename,
  onDelete,
}: {
  item: ChatConversationItem;
  active: boolean;
  onSelect: (id: string) => void;
  onRename: (item: ChatConversationItem) => void;
  onDelete: (item: ChatConversationItem) => void;
}) {
  const { t } = useTranslation();
  const can = useCan();
  const title = item.title ?? t(NEW_CHAT_TITLE);
  const Icon = item.locked ? Lock : item.question ? FileQuestion : MessageCircle;
  return (
    <li
      className={cn(
        'flex items-center rounded-2xl pr-1 transition-colors',
        active ? 'bg-accent' : 'hover:bg-surface-low',
      )}
    >
      <button
        type="button"
        aria-current={active ? 'true' : undefined}
        onClick={() => onSelect(item.id)}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl py-2 pl-3 text-left focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none"
      >
        <Icon
          aria-hidden
          className={cn('size-4 shrink-0', active ? 'text-brand' : 'text-subtle')}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
          <span className="block text-xs text-subtle">
            {item.locked
              ? t('Khóa tới khi nộp bài đang luyện')
              : timeAgo(item.lastMessageAt ?? item.createdAt)}
          </span>
        </span>
      </button>
      {!item.locked && can(PERMISSION.AI_CHAT_UPDATE) && (
        <button
          type="button"
          aria-label={t('Đổi tên {{title}}', { title })}
          title={t('Đổi tên')}
          onClick={() => onRename(item)}
          className={iconButtonClass}
        >
          <Pencil aria-hidden className="size-4" />
        </button>
      )}
      {!item.locked && can(PERMISSION.AI_CHAT_DELETE) && (
        <button
          type="button"
          aria-label={t('Xóa {{title}}', { title })}
          title={t('Xóa')}
          onClick={() => onDelete(item)}
          className={iconButtonClass}
        >
          <Trash2 aria-hidden className="size-4" />
        </button>
      )}
    </li>
  );
}

function RenameDialog({
  conversation,
  onClose,
}: {
  conversation: ChatConversationItem;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(conversation.title ?? '');
  const [rename, { isLoading, error }] = useRenameChatConversationMutation();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    const { data } = await rename({
      id: conversation.id,
      renameChatConversationDto: { title: title.trim() },
    });
    if (data) onClose();
  };
  return (
    <AppDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('Đổi tên hội thoại')}
      description={t('Đặt tên dễ nhớ để tìm lại nhanh hơn.')}
      busy={isLoading}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-xl px-4"
            onClick={onClose}
            disabled={isLoading}
          >
            {t('Hủy')}
          </Button>
          <Button
            type="submit"
            form="rename-chat"
            className="h-11 rounded-xl px-4"
            disabled={isLoading || !title.trim()}
          >
            {t('Lưu')}
          </Button>
        </>
      }
    >
      <form id="rename-chat" onSubmit={(event) => void submit(event)}>
        <label htmlFor="chat-title" className="text-sm font-semibold text-foreground">
          {t('Tên hội thoại')}
        </label>
        <input
          id="chat-title"
          autoFocus
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(event) => setTitle(event.target.value)}
          className="mt-1.5 h-11 w-full rounded-xl border bg-surface-low px-3.5 text-base outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 sm:text-sm"
        />
        {error && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {toApiError(error).message}
          </p>
        )}
      </form>
    </AppDialog>
  );
}

function DeleteDialog({
  conversation,
  onClose,
  onDeleted,
}: {
  conversation: ChatConversationItem;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [remove, { isLoading, error }] = useDeleteChatConversationMutation();
  const confirm = async () => {
    const result = await remove(conversation.id);
    // Đã bị xóa ở tab khác thì cũng coi như xong
    if (result.error && toApiError(result.error).code !== 'CHAT_CONVERSATION_NOT_FOUND') return;
    dispatch(conversationForgotten(conversation.id));
    toast.success(t('Đã xóa hội thoại'));
    onDeleted();
    onClose();
  };
  return (
    <AppDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('Xóa hội thoại?')}
      description={t(
        '"{{title}}" và mọi tin nhắn sẽ bị xóa hẳn, không khôi phục được. Lượt đã dùng không được trả lại.',
        { title: conversation.title ?? t(NEW_CHAT_TITLE) },
      )}
      busy={isLoading}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-xl px-4"
            onClick={onClose}
            disabled={isLoading}
          >
            {t('Hủy')}
          </Button>
          <Button
            type="button"
            className="h-11 rounded-xl bg-destructive px-4 hover:bg-destructive/90"
            onClick={() => void confirm()}
            disabled={isLoading}
          >
            {isLoading ? t('Đang xóa…') : t('Xóa')}
          </Button>
        </>
      }
    >
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {toApiError(error).message}
        </p>
      )}
    </AppDialog>
  );
}

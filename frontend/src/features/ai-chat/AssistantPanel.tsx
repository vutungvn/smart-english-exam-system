import { lazy, Suspense, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { chatRestored, selectAiChat } from '@/store/slice/ai-chat-slice';
import { selectCurrentUser } from '@/store/slice/auth-slice';
import { loadChatSession, saveChatSession } from './chat-session';

// Chỉ tải mã của khung chat (Markdown, danh sách…) khi học viên mở lần đầu
const ChatPanel = lazy(() =>
  import('./components/ChatPanel').then((module) => ({ default: module.ChatPanel })),
);

/** Gắn khung chat vào khu học viên, nhớ hội thoại đang mở dở trong tab. `hidden`: đang ở trang trợ giảng */
export function AssistantPanel({ hidden }: { hidden: boolean }) {
  const dispatch = useAppDispatch();
  const userId = useAppSelector(selectCurrentUser)?.id;
  const { restored, panelOpen, conversationId } = useAppSelector(selectAiChat);

  useEffect(() => {
    if (!userId) return;
    if (restored) saveChatSession(userId, { panelOpen, conversationId });
    else dispatch(chatRestored(loadChatSession(userId)));
  }, [userId, restored, panelOpen, conversationId, dispatch]);

  if (hidden || !panelOpen) return null;
  return (
    <Suspense fallback={null}>
      <ChatPanel />
    </Suspense>
  );
}

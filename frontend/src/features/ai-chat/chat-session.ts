const STORAGE_KEY = 'smart-english-exam:ai-chat';

interface ChatSession {
  panelOpen: boolean;
  conversationId: string | null;
}

/** Chỉ nhớ mã hội thoại trong tab (sessionStorage), không lưu nội dung; người khác đăng nhập thì bỏ qua */
export function loadChatSession(userId: string): ChatSession | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as
      (Partial<ChatSession> & { userId?: string }) | null;
    if (saved?.userId !== userId) return null;
    return {
      panelOpen: saved.panelOpen === true,
      conversationId: typeof saved.conversationId === 'string' ? saved.conversationId : null,
    };
  } catch {
    return null;
  }
}

export function saveChatSession(userId: string, session: ChatSession): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ userId, ...session }));
  } catch {
    // không lưu được thì tải lại trang sẽ mở hội thoại mới
  }
}

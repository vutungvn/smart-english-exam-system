import type {
  AiQuota,
  ChatConversationDetail,
  ChatExchange,
  ChatMessageItem,
} from '@/api/generated';
import { enhancedApi as api } from '@/api/enhance';
import { toApiError } from '@/api/errors';
import type { AppDispatch, RootState } from '@/store/store';
import {
  messageDelivered,
  messageFailed,
  messageReturned,
  messageSending,
  NEW_CHAT,
  newChatCreated,
  noticeShown,
  questionOpened,
  questionOpenFailed,
  questionOpening,
  type QuestionTarget,
} from '@/store/slice/ai-chat-slice';
import { newClientId } from './chat-meta';
import { appendDelta, prependOlder, upsertMessages } from './messages';

type Thunk<T = void> = (dispatch: AppDispatch, getState: () => RootState) => T;

/** Sự kiện Socket.IO namespace /chat (khớp ChatEvents ở backend) */
export interface ChatEvents {
  'chat:start': { conversationId: string; message: ChatMessageItem; reply: ChatMessageItem };
  'chat:delta': { conversationId: string; messageId: string; offset: number; text: string };
  'chat:end': {
    conversationId: string;
    messageId: string;
    reply: ChatMessageItem | null;
    quota: AiQuota;
  };
}

const latest = (id: string) => ({ id });
// Kiểu của store không biết các tag thêm ở enhance.ts, dữ liệu cache vẫn là một
const cachedPage = (state: RootState, id: string) =>
  api.endpoints.listChatMessages.select(latest(id))(state as never).data?.data;

function refetchMessages(id: string): Thunk {
  return (dispatch) => {
    void dispatch(
      api.endpoints.listChatMessages.initiate(latest(id), {
        forceRefetch: true,
        subscribe: false,
      }),
    );
  };
}

function putMessages(id: string, messages: ChatMessageItem[]): Thunk {
  return (dispatch, getState) => {
    if (!cachedPage(getState(), id)) return; // chưa mở hội thoại này: mở ra sẽ tự tải
    dispatch(
      api.util.updateQueryData('listChatMessages', latest(id), (draft) => {
        draft.data.items = upsertMessages(draft.data.items, messages);
      }),
    );
  };
}

function putStatus(change: { quota?: AiQuota; activeConversationId?: string | null }): Thunk {
  return (dispatch) => {
    dispatch(
      api.util.updateQueryData('getChatStatus', undefined, (draft) => {
        Object.assign(draft.data, change);
      }),
    );
  };
}

function putExchange(id: string, { message, reply, quota }: ChatExchange): Thunk {
  return (dispatch) => {
    dispatch(putMessages(id, [message, reply]));
    dispatch(putStatus({ quota }));
  };
}

export function chatStarted(event: ChatEvents['chat:start']): Thunk {
  return (dispatch, getState) => {
    const { conversationId, message, reply } = event;
    const outgoing = getState().aiChat.outbox[conversationId];
    dispatch(putMessages(conversationId, [message, reply]));
    dispatch(putStatus({ activeConversationId: conversationId }));
    // Tới trước phản hồi của request gửi: bỏ tin tạm để không hiện hai lần
    if (outgoing?.content === message.content) dispatch(messageDelivered(conversationId));
    // Gửi từ tab khác: danh sách hội thoại ở tab này chưa biết
    else dispatch(api.util.invalidateTags(['Chat List', 'Chat Detail']));
  };
}

export function chatDelta(event: ChatEvents['chat:delta']): Thunk {
  return (dispatch, getState) => {
    const { conversationId, messageId, offset, text } = event;
    const page = cachedPage(getState(), conversationId);
    if (!page) return;
    const message = page.items.find((item) => item.id === messageId);
    const content =
      message?.status === 'STREAMING' ? appendDelta(message.content, offset, text) : null;
    // Vào giữa chừng hoặc vừa nối lại: thiếu đoạn thì lấy phần đã có từ máy chủ
    if (content === null) {
      dispatch(refetchMessages(conversationId));
      return;
    }
    dispatch(
      api.util.updateQueryData('listChatMessages', latest(conversationId), (draft) => {
        const target = draft.data.items.find((item) => item.id === messageId);
        if (target) target.content = content;
      }),
    );
  };
}

export function chatEnded(event: ChatEvents['chat:end']): Thunk {
  return (dispatch) => {
    dispatch(putStatus({ quota: event.quota, activeConversationId: null }));
    if (event.reply) dispatch(putMessages(event.conversationId, [event.reply]));
    // Vừa bắt đầu làm bài: tải lại để khung chuyển sang trạng thái khóa
    else dispatch(api.util.invalidateTags(['AI Chat']));
  };
}

/** Tin cũ hơn được thêm vào đầu danh sách đang xem. false: không tải được */
export function loadOlderMessages(id: string): Thunk<Promise<boolean>> {
  return async (dispatch, getState) => {
    const before = cachedPage(getState(), id)?.items.at(0)?.seq;
    if (!before) return true;
    const { data } = await dispatch(
      api.endpoints.listChatMessages.initiate({ id, before }, { subscribe: false }),
    );
    if (!data) return false;
    dispatch(
      api.util.updateQueryData('listChatMessages', latest(id), (draft) => {
        draft.data = prependOlder(draft.data, data.data);
      }),
    );
    return true;
  };
}

/** Lỗi do mạng: không biết tin đã tới chưa, giữ lại để gửi lại đúng mã cũ */
const isUnreachable = (code: string) => code === 'NETWORK_ERROR' || code === 'UNKNOWN_ERROR';

/**
 * Gửi tin. Hội thoại mới (conversationId = null) chỉ được tạo ở đây, nên mở khung rồi đóng không để
 * lại hội thoại trống; `onCreated` để trang đổi địa chỉ
 */
export function sendMessage(input: {
  conversationId: string | null;
  content: string;
  clientId?: string;
  onCreated?: (id: string) => void;
}): Thunk<Promise<void>> {
  return async (dispatch, getState) => {
    let key = input.conversationId ?? NEW_CHAT;
    if (getState().aiChat.outbox[key]?.state === 'sending') return;
    const { content, clientId = newClientId() } = input;
    dispatch(messageSending({ key, clientId, content }));
    try {
      if (input.conversationId === null) {
        const { data } = await dispatch(
          api.endpoints.openChatConversation.initiate({}, { track: false }),
        ).unwrap();
        await dispatch(putConversation(data));
        await dispatch(
          api.util.upsertQueryData('listChatMessages', latest(data.id), {
            success: true,
            status: 200,
            data: { items: [], hasMore: false },
          }),
        );
        dispatch(newChatCreated(data.id));
        key = data.id;
        input.onCreated?.(key);
      }
      const { data } = await dispatch(
        api.endpoints.sendChatMessage.initiate(
          { id: key, sendChatMessageDto: { clientId, content } },
          { track: false },
        ),
      ).unwrap();
      dispatch(putExchange(key, data));
      dispatch(messageDelivered(key));
      // Tin đầu gửi khi danh sách chưa tải xong: bảo đảm hai tin vừa gửi có mặt
      if (!cachedPage(getState(), key)) dispatch(refetchMessages(key));
    } catch (error) {
      const { code, message } = toApiError(error);
      if (isUnreachable(code)) {
        dispatch(messageFailed(key));
        return;
      }
      dispatch(messageReturned({ key, notice: { code, message } }));
      dispatch(api.util.invalidateTags(['AI Chat'])); // hết lượt, bị khóa, đã xóa: cập nhật theo
    }
  };
}

function putConversation(conversation: ChatConversationDetail): Thunk<Promise<void>> {
  return async (dispatch) => {
    await dispatch(
      api.util.upsertQueryData('getChatConversation', conversation.id, {
        success: true,
        status: 200,
        data: conversation,
      }),
    );
  };
}

/** Nút "Hỏi trợ giảng" ở trang xem lại: mở khung ngay, vào hội thoại của câu đó */
export function askAboutQuestion(target: QuestionTarget): Thunk<Promise<void>> {
  return async (dispatch) => {
    const requestId = newClientId();
    dispatch(questionOpening({ ...target, requestId }));
    const { attemptId, examQuestionId } = target;
    try {
      const { data } = await dispatch(
        api.endpoints.openChatConversation.initiate(
          { attemptId, examQuestionId },
          { track: false },
        ),
      ).unwrap();
      await dispatch(putConversation(data));
      dispatch(questionOpened({ requestId, conversationId: data.id }));
    } catch (error) {
      dispatch(questionOpenFailed({ requestId, message: toApiError(error).message }));
    }
  };
}

export function stopReply(id: string, messageId: string): Thunk<Promise<void>> {
  return async (dispatch) => {
    try {
      const { data } = await dispatch(
        api.endpoints.stopChatReply.initiate({ id, messageId }, { track: false }),
      ).unwrap();
      dispatch(putMessages(id, [data]));
    } catch (error) {
      const { code, message } = toApiError(error);
      dispatch(noticeShown({ key: id, notice: { code, message } }));
    }
  };
}

export function retryReply(id: string, messageId: string): Thunk<Promise<void>> {
  return async (dispatch) => {
    try {
      const { data } = await dispatch(
        api.endpoints.retryChatReply.initiate({ id, messageId }, { track: false }),
      ).unwrap();
      dispatch(putExchange(id, data));
    } catch (error) {
      const { code, message } = toApiError(error);
      dispatch(noticeShown({ key: id, notice: { code, message } }));
      dispatch(api.util.invalidateTags(['AI Chat']));
    }
  };
}

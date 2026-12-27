import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ErrorCode } from '@/api/generated';
import type { ClientErrorCode } from '@/api/errors';
import { sessionCleared } from './auth-slice';

/** Khóa của hội thoại chưa có trên máy chủ: chỉ tạo khi học viên gửi tin đầu tiên */
export const NEW_CHAT = 'new';

/** Câu mở từ nút "Hỏi trợ giảng" ở trang xem lại */
export interface QuestionTarget {
  attemptId: string;
  examQuestionId: string;
  number: number;
}

/** Tin đang gửi, hoặc chưa tới được máy chủ. Gửi lại dùng đúng clientId cũ nên không sinh tin trùng */
export interface OutgoingMessage {
  clientId: string;
  content: string;
  state: 'sending' | 'failed';
}

export interface ChatNotice {
  code: ErrorCode | ClientErrorCode;
  message: string;
}

/** Trạng thái phía trình duyệt của trợ giảng. Tin nhắn, hội thoại nằm ở cache RTK Query */
export interface AiChatState {
  /** Đã đọc lại trạng thái lưu trong tab sau khi tải trang */
  restored: boolean;
  panelOpen: boolean;
  /** Hội thoại đang mở dở; null: hội thoại mới */
  conversationId: string | null;
  opening: (QuestionTarget & { requestId: string }) | null;
  openError: { target: QuestionTarget; message: string } | null;
  /** true: vừa mất kết nối nhận chữ, đang nối lại */
  connectionLost: boolean;
  drafts: Record<string, string>;
  outbox: Record<string, OutgoingMessage>;
  notices: Record<string, ChatNotice>;
}

const initialState: AiChatState = {
  restored: false,
  panelOpen: false,
  conversationId: null,
  opening: null,
  openError: null,
  connectionLost: false,
  drafts: {},
  outbox: {},
  notices: {},
};

export const aiChatSlice = createSlice({
  name: 'aiChat',
  initialState,
  reducers: {
    panelOpened: (state) => {
      state.panelOpen = true;
    },
    panelClosed: (state) => {
      state.panelOpen = false;
      state.openError = null;
    },
    /** Tải lại trang: mở lại đúng hội thoại đang xem dở */
    chatRestored: (
      state,
      { payload }: PayloadAction<{ panelOpen: boolean; conversationId: string | null } | null>,
    ) => {
      state.restored = true;
      // Vào thẳng một hội thoại bằng địa chỉ: giữ hội thoại đó
      if (!payload || state.panelOpen || state.conversationId) return;
      state.panelOpen = payload.panelOpen;
      state.conversationId = payload.conversationId;
    },
    conversationSelected: (state, { payload }: PayloadAction<string | null>) => {
      state.conversationId = payload;
      state.opening = null;
      state.openError = null;
    },
    questionOpening: (
      state,
      { payload }: PayloadAction<QuestionTarget & { requestId: string }>,
    ) => {
      state.panelOpen = true;
      state.opening = payload;
      state.openError = null;
    },
    /** Bấm câu khác khi câu trước chưa mở xong: chỉ nhận kết quả của lần bấm cuối */
    questionOpened: (
      state,
      { payload }: PayloadAction<{ requestId: string; conversationId: string }>,
    ) => {
      if (state.opening?.requestId !== payload.requestId) return;
      state.opening = null;
      state.conversationId = payload.conversationId;
    },
    questionOpenFailed: (
      state,
      { payload }: PayloadAction<{ requestId: string; message: string }>,
    ) => {
      if (state.opening?.requestId !== payload.requestId) return;
      const { attemptId, examQuestionId, number } = state.opening;
      state.openError = {
        target: { attemptId, examQuestionId, number },
        message: payload.message,
      };
      state.opening = null;
    },
    connectionChanged: (state, { payload }: PayloadAction<'connected' | 'lost' | 'closed'>) => {
      state.connectionLost = payload === 'lost';
    },
    draftChanged: (state, { payload }: PayloadAction<{ key: string; text: string }>) => {
      state.drafts[payload.key] = payload.text;
    },
    messageSending: (
      state,
      { payload }: PayloadAction<{ key: string; clientId: string; content: string }>,
    ) => {
      const { key, clientId, content } = payload;
      state.outbox[key] = { clientId, content, state: 'sending' };
      delete state.notices[key];
    },
    /** Hội thoại mới vừa có mã: chuyển tin đang gửi, chữ gõ dở sang mã đó */
    newChatCreated: (state, { payload: id }: PayloadAction<string>) => {
      for (const map of [state.drafts, state.outbox, state.notices] as Record<string, unknown>[]) {
        if (NEW_CHAT in map) map[id] = map[NEW_CHAT];
        delete map[NEW_CHAT];
      }
      if (state.conversationId === null) state.conversationId = id;
    },
    messageDelivered: (state, { payload: key }: PayloadAction<string>) => {
      delete state.outbox[key];
    },
    /** Không tới được máy chủ: giữ tin để gửi lại */
    messageFailed: (state, { payload: key }: PayloadAction<string>) => {
      const message = state.outbox[key];
      if (message) message.state = 'failed';
    },
    /** Máy chủ từ chối (hết lượt, đang trả lời câu khác…) hoặc học viên bỏ gửi: trả chữ về ô nhập */
    messageReturned: (state, { payload }: PayloadAction<{ key: string; notice?: ChatNotice }>) => {
      const { key, notice } = payload;
      const message = state.outbox[key];
      if (message) {
        state.drafts[key] = [message.content, state.drafts[key]].filter(Boolean).join('\n');
      }
      delete state.outbox[key];
      if (notice) state.notices[key] = notice;
    },
    noticeShown: (state, { payload }: PayloadAction<{ key: string; notice: ChatNotice }>) => {
      state.notices[payload.key] = payload.notice;
    },
    noticeDismissed: (state, { payload: key }: PayloadAction<string>) => {
      delete state.notices[key];
    },
    conversationForgotten: (state, { payload: id }: PayloadAction<string>) => {
      if (state.conversationId === id) state.conversationId = null;
      delete state.drafts[id];
      delete state.outbox[id];
      delete state.notices[id];
    },
  },
  // Đăng xuất, hết phiên: không để lại gì của người trước
  extraReducers: (builder) => builder.addCase(sessionCleared, () => initialState),
  selectors: { selectAiChat: (state) => state },
});

export const {
  panelOpened,
  panelClosed,
  chatRestored,
  conversationSelected,
  questionOpening,
  questionOpened,
  questionOpenFailed,
  connectionChanged,
  draftChanged,
  messageSending,
  newChatCreated,
  messageDelivered,
  messageFailed,
  messageReturned,
  noticeShown,
  noticeDismissed,
  conversationForgotten,
} = aiChatSlice.actions;
export const { selectAiChat } = aiChatSlice.selectors;

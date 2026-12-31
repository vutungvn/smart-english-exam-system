import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { baseApi } from '@/api/base-api';
import '@/api/enhance';
import type { ChatConversationDetail, ChatMessageItem } from '@/api/generated';
import { PERMISSION, type PermissionCode } from '@/features/auth/permissions';
import { aiChatSlice, conversationSelected, selectAiChat } from '@/store/slice/ai-chat-slice';
import { authSlice, sessionCleared, type AuthState } from '@/store/slice/auth-slice';
import { themeSlice } from '@/store/slice/theme-slice';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { makeUser } from '@/test/fixtures';
import { chatDelta, chatEnded, chatStarted } from './chat-actions';
import { ConversationView } from './components/ConversationView';

// Chạy với store và RTK Query thật, chỉ thay máy chủ bằng fetch giả

const ID = 'c1';
const quota = { limit: 30, used: 3, remaining: 27, resetAt: '2026-12-28T00:00:00Z' };
const message = (seq: number, overrides: Partial<ChatMessageItem> = {}): ChatMessageItem => ({
  id: `m${seq}`,
  seq,
  role: seq % 2 ? 'USER' : 'ASSISTANT',
  status: 'DONE',
  content: `tin ${seq}`,
  sources: [],
  createdAt: '2026-12-27T00:00:00Z',
  ...overrides,
});
const detail: ChatConversationDetail = {
  id: ID,
  title: 'Despite',
  question: null,
  locked: false,
  createdAt: '2026-12-27T00:00:00Z',
  lastMessageAt: null,
  questionNumber: null,
  answeredWrong: false,
};

let status: object;
let items: ChatMessageItem[];
let conversation: ChatConversationDetail;
/** Trả lời riêng cho từng lần gửi tin; hết thì gửi thành công */
let onSend: (() => Response | Promise<Response>)[];
let sent: { clientId: string; content: string }[];

const ok = (data: unknown, code = 200) =>
  Response.json({ success: true, status: code, data }, { status: code });
const fail = (code: number, name: string, text: string) =>
  Response.json(
    { success: false, status: code, error: { code: name, message: text, details: null } },
    { status: code },
  );

async function server(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace('/api/v1/ai/chat', '');
  if (path === '/status') return ok(status);
  if (path === '/conversations' && request.method === 'POST') return ok(conversation);
  if (path === `/conversations/${ID}`) return ok(conversation);
  if (path === `/conversations/${ID}/messages`) {
    if (request.method === 'GET') return ok({ items, hasMore: false });
    const body = (await request.json()) as { clientId: string; content: string };
    sent.push(body);
    const custom = onSend.shift();
    if (custom) return custom();
    const exchange = {
      message: message(1, { content: body.content }),
      reply: message(2, { status: 'STREAMING', content: '' }),
      quota: { ...quota, used: 4, remaining: 26 },
    };
    items = [exchange.message, exchange.reply];
    return ok(exchange, 201);
  }
  throw new Error(`Chưa giả lập ${request.method} ${path}`);
}

beforeEach(() => {
  status = { lockedByExam: false, simulated: false, quota, activeConversationId: null };
  items = [];
  conversation = detail;
  onSend = [];
  sent = [];
  const RealRequest = Request;
  vi.stubGlobal(
    'Request',
    class extends RealRequest {
      constructor(input: string, init?: RequestInit) {
        super(new URL(input, 'http://localhost'), init);
      }
    },
  );
  vi.stubGlobal('fetch', vi.fn(server));
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const ALL = [PERMISSION.AI_CHAT_VIEW, PERMISSION.AI_CHAT_CREATE];

function Harness() {
  const { conversationId } = useAppSelector(selectAiChat);
  const dispatch = useAppDispatch();
  return (
    <ConversationView
      conversationId={conversationId}
      onSelect={(id) => dispatch(conversationSelected(id))}
    />
  );
}

function open(conversationId: string | null = ID, permissions: PermissionCode[] = ALL) {
  const auth: AuthState = {
    status: 'authenticated',
    accessToken: 't',
    user: makeUser({ permissions }),
  };
  const store = configureStore({
    reducer: {
      [authSlice.reducerPath]: authSlice.reducer,
      [aiChatSlice.reducerPath]: aiChatSlice.reducer,
      theme: themeSlice.reducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
    preloadedState: { auth },
  });
  store.dispatch(conversationSelected(conversationId));
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Harness />
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

const input = () => screen.findByRole('textbox', { name: 'Câu hỏi cho trợ giảng' });

describe('Hội thoại với trợ giảng AI', () => {
  it('hội thoại mới: bấm gợi ý là gửi, chữ hiện dần, xong thì có nguồn và lượt còn lại', async () => {
    const user = userEvent.setup();
    const store = open(null);
    const suggestion = 'Khi nào dùng despite và although?';
    await user.click(await screen.findByRole('button', { name: suggestion }));
    expect(await screen.findByText('Đang suy nghĩ…')).toBeInTheDocument();
    expect(sent[0].content).toBe(suggestion);
    expect(screen.getAllByText(suggestion)).toHaveLength(1);
    expect(store.getState().aiChat).toMatchObject({ conversationId: ID, outbox: {} });
    expect(await screen.findByText('Còn 26/30 lượt hôm nay')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dừng trả lời' })).toBeInTheDocument();

    const delta = (offset: number, text: string) =>
      act(() => store.dispatch(chatDelta({ conversationId: ID, messageId: 'm2', offset, text })));
    delta(0, '**Despite** đi ');
    delta(0, '**Despite** đi '); // đoạn lặp không nhân đôi chữ
    delta(15, 'với danh từ');
    expect((await screen.findByText('Despite')).tagName).toBe('STRONG');
    expect(screen.getByText(/đi với danh từ/)).toBeInTheDocument();

    const reply = message(2, {
      content: '**Despite** đi với danh từ.',
      sources: [
        {
          source: 'EXPLANATION',
          id: 's1',
          title: 'Câu 112 · Đề số 1',
          available: true,
          attemptId: 'a1',
          examQuestionId: 'q1',
        },
        {
          source: 'NOTE',
          id: 's2',
          title: 'Ghi chú cũ',
          available: false,
          attemptId: null,
          examQuestionId: null,
        },
      ],
    });
    items = [items[0], reply];
    act(() => store.dispatch(chatEnded({ conversationId: ID, messageId: 'm2', reply, quota })));
    await user.click(await screen.findByRole('button', { name: 'Nguồn (2)' }));
    expect(screen.getByRole('link', { name: 'Câu 112 · Đề số 1' })).toHaveAttribute(
      'href',
      '/app/attempts/a1/review?q=q1',
    );
    expect(screen.getByText('Không còn')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi' })).toBeInTheDocument();
  });

  it('lỡ mất đoạn chữ: tải lại phần đã có từ máy chủ', async () => {
    items = [message(1), message(2, { status: 'STREAMING', content: 'Xin ' })];
    const store = open();
    expect(await screen.findByText('Xin')).toBeInTheDocument();
    items = [message(1), message(2, { status: 'STREAMING', content: 'Xin chào các bạn' })];
    act(() =>
      store.dispatch(chatDelta({ conversationId: ID, messageId: 'm2', offset: 13, text: 'bạn' })),
    );
    expect(await screen.findByText('Xin chào các bạn')).toBeInTheDocument();
  });

  it('mất mạng khi gửi: giữ tin, gửi lại dùng đúng mã cũ', async () => {
    onSend = [() => Promise.reject(new TypeError('Failed to fetch'))];
    const user = userEvent.setup();
    open();
    await user.type(await input(), 'Xin chào{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Gửi lại' }));
    expect(await screen.findByText('Đang suy nghĩ…')).toBeInTheDocument();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
    expect(screen.getAllByText('Xin chào')).toHaveLength(1);
  });

  it('đang trả lời ở hội thoại khác: trả chữ về ô nhập và dẫn tới hội thoại đó', async () => {
    status = { ...status, activeConversationId: 'c2' };
    onSend = [() => fail(409, 'CHAT_REPLY_IN_PROGRESS', 'Trợ giảng đang trả lời')];
    const user = userEvent.setup();
    open();
    await user.type(await input(), 'Câu hỏi của mình{Enter}');
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('button', { name: 'Mở hội thoại đó' })).toBeInTheDocument();
    expect(await input()).toHaveValue('Câu hỏi của mình');
  });

  it('tin gửi từ tab khác hiện ở tab này', async () => {
    const store = open();
    await screen.findByText('Mình giúp gì được cho bạn?');
    act(() =>
      store.dispatch(
        chatStarted({
          conversationId: ID,
          message: message(1, { content: 'Hỏi từ tab khác' }),
          reply: message(2, { status: 'STREAMING', content: '' }),
        }),
      ),
    );
    expect(await screen.findByText('Hỏi từ tab khác')).toBeInTheDocument();
  });

  it('nội dung có HTML, liên kết, ảnh chỉ hiện dạng chữ', async () => {
    items = [
      message(1),
      message(2, {
        content:
          '<img src=x onerror=alert(1)> [bấm](javascript:alert(1)) ![ảnh](http://x/a.png)\n\n<script>alert(1)</script>',
      }),
    ];
    open();
    const log = await screen.findByRole('log');
    await waitFor(() => expect(log).toHaveTextContent('bấm'));
    expect(log.querySelector('img, a, script')).toBeNull();
    expect(log).toHaveTextContent('<script>alert(1)</script>');
  });

  it('câu lỗi: ghi rõ không tính lượt, chỉ câu cuối có nút Thử lại', async () => {
    items = [message(1), message(2, { status: 'FAILED', content: '' })];
    open();
    expect(await screen.findByText(/không tính lượt/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('dừng khi chưa có chữ: nói rõ, không để bong bóng rỗng', async () => {
    items = [message(1), message(2, { status: 'STOPPED', content: '' })];
    open();
    expect(await screen.findByText('Bạn đã dừng trước khi có câu trả lời.')).toBeInTheDocument();
  });

  it('hết lượt: khóa ô nhập, lịch sử vẫn xem được', async () => {
    status = { ...status, quota: { ...quota, remaining: 0 } };
    items = [message(1), message(2)];
    open();
    expect(await screen.findByText('tin 2')).toBeInTheDocument();
    expect(await input()).toBeDisabled();
    expect(screen.getByText(/có lượt mới lúc/)).toBeInTheDocument();
  });

  it('đang thi: khóa toàn bộ, không hiện nội dung cũ', async () => {
    status = { ...status, lockedByExam: true };
    items = [message(1), message(2)];
    open();
    expect(await screen.findByText('Trợ giảng tạm khóa khi thi')).toBeInTheDocument();
    expect(screen.queryByText('tin 2')).not.toBeInTheDocument();
  });

  it('chỉ có quyền xem: thấy lịch sử, không có ô nhập và gợi ý', async () => {
    items = [message(1), message(2)];
    open(ID, [PERMISSION.AI_CHAT_VIEW]);
    expect(await screen.findByText('tin 2')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('đăng xuất: xóa sạch trạng thái chat', async () => {
    const store = open();
    await userEvent.type(await input(), 'riêng tư');
    act(() => store.dispatch(sessionCleared()));
    expect(store.getState().aiChat).toMatchObject({ conversationId: null, drafts: {} });
  });
});

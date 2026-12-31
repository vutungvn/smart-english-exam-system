import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { enhancedApi as api } from '@/api/enhance';
import { useGetChatStatusQuery } from '@/api/generated';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { connectionChanged } from '@/store/slice/ai-chat-slice';
import { selectAccessToken } from '@/store/slice/auth-slice';
import { chatDelta, chatEnded, chatStarted, type ChatEvents } from './chat-actions';

/** Chờ một chút sau khi bị ngắt vì hết hạn token rồi mới gọi API (để chắc chắn token đã hết hạn) */
const REAUTH_DELAY_MS = 1000;
/** Nhịp hỏi lại trạng thái: bài thi có thể bắt đầu hoặc nộp ở tab, thiết bị khác */
const STATUS_POLL_MS = 20_000;
const FOCUS_REFRESH_MS = 5000;

type ChatSocket = Socket<{ [E in keyof ChatEvents]: (event: ChatEvents[E]) => void }>;

/**
 * Nhận câu trả lời của trợ giảng qua Socket.IO namespace /chat, ghi thẳng vào cache tin nhắn. Chỉ đặt
 * trong khung chat, trang trợ giảng: đóng chat thì ngắt kết nối, câu trả lời vẫn chạy tiếp ở máy chủ
 */
export function ChatListener() {
  const token = useAppSelector(selectAccessToken);
  const dispatch = useAppDispatch();
  useGetChatStatusQuery(undefined, {
    pollingInterval: STATUS_POLL_MS,
    refetchOnMountOrArgChange: true,
  });

  useEffect(() => {
    if (!token) return;
    const socket: ChatSocket = io('/chat', { auth: { token }, transports: ['websocket'] });
    let reauthTimer: ReturnType<typeof setTimeout> | undefined;
    let connectedBefore = false;

    // Gọi một API nhẹ: base-api tự làm mới token, token mới làm effect này chạy lại
    const reauth = () => {
      clearTimeout(reauthTimer);
      reauthTimer = setTimeout(() => {
        void dispatch(
          api.endpoints.getChatStatus.initiate(undefined, { forceRefetch: true, subscribe: false }),
        );
      }, REAUTH_DELAY_MS);
    };

    socket.on('connect', () => {
      dispatch(connectionChanged('connected'));
      // Nối lại sau khi rớt mạng: lấy phần chữ đã lỡ
      if (connectedBefore) dispatch(api.util.invalidateTags(['AI Chat']));
      connectedBefore = true;
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'UNAUTHORIZED') reauth();
      else dispatch(connectionChanged('lost'));
    });
    socket.on('disconnect', (reason) => {
      if (reason === 'io client disconnect') return;
      if (reason === 'io server disconnect') reauth();
      else dispatch(connectionChanged('lost'));
    });
    socket.on('chat:start', (event) => dispatch(chatStarted(event)));
    socket.on('chat:delta', (event) => dispatch(chatDelta(event)));
    socket.on('chat:end', (event) => dispatch(chatEnded(event)));

    return () => {
      clearTimeout(reauthTimer);
      socket.disconnect();
      dispatch(connectionChanged('closed'));
    };
  }, [token, dispatch]);

  // Quay lại từ tab khác: hội thoại có thể đã đổi tên, bị xóa, hoặc vừa bắt đầu thi
  useEffect(() => {
    let refreshedAt = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - refreshedAt < FOCUS_REFRESH_MS) return;
      refreshedAt = Date.now();
      dispatch(api.util.invalidateTags(['AI Chat']));
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [dispatch]);

  return null;
}

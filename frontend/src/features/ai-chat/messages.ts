import type { ChatMessageItem, ChatMessagePage } from '@/api/generated';

// Ghép tin nhắn từ ba nguồn tới không theo thứ tự: danh sách tải về, phản hồi khi gửi, Socket.IO.
// Hàm thuần để test riêng

/** Bản mới hơn của cùng một tin; phản hồi tới muộn không được kéo lùi chữ đã hiện */
export function fresher(
  current: ChatMessageItem | undefined,
  incoming: ChatMessageItem,
): ChatMessageItem {
  if (!current || incoming.status !== 'STREAMING') return incoming;
  if (current.status === 'STREAMING') {
    return current.content.length > incoming.content.length ? current : incoming;
  }
  // Chỉ câu lỗi mới chạy lại được (bấm "Thử lại")
  return current.status === 'FAILED' ? incoming : current;
}

/** Trang mới nhất tải lại: giữ các tin cũ đã cuộn lên xem */
export function mergeLatest(current: ChatMessagePage, incoming: ChatMessagePage): ChatMessagePage {
  const first = incoming.items.at(0)?.seq;
  const last = incoming.items.at(-1)?.seq;
  // Tải lại lúc tin đầu tiên còn đang gửi: danh sách rỗng này đã cũ
  if (first === undefined || last === undefined) return current;
  // Lâu không mở, có nhiều tin mới hơn một trang: phần giữa bị thiếu nên bắt đầu lại từ trang mới
  if (incoming.hasMore && !current.items.some((item) => item.seq >= first)) return incoming;
  const known = new Map(current.items.map((item) => [item.id, item]));
  const older = current.items.filter((item) => item.seq < first);
  return {
    items: [
      ...older,
      ...incoming.items.map((item) => fresher(known.get(item.id), item)),
      ...current.items.filter((item) => item.seq > last),
    ],
    hasMore: older.length > 0 ? current.hasMore : incoming.hasMore,
  };
}

export function prependOlder(current: ChatMessagePage, older: ChatMessagePage): ChatMessagePage {
  const first = current.items.at(0)?.seq ?? Number.POSITIVE_INFINITY;
  return {
    items: [...older.items.filter((item) => item.seq < first), ...current.items],
    hasMore: older.hasMore,
  };
}

export function upsertMessages(
  items: readonly ChatMessageItem[],
  incoming: readonly ChatMessageItem[],
): ChatMessageItem[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, fresher(byId.get(item.id), item));
  return [...byId.values()].sort((a, b) => a.seq - b.seq);
}

/** Nối một đoạn chữ theo vị trí; null: thiếu đoạn phía trước, phải tải lại */
export function appendDelta(content: string, offset: number, text: string): string | null {
  if (offset > content.length) return null;
  if (offset + text.length <= content.length) return content; // đoạn đã có
  return content.slice(0, offset) + text;
}

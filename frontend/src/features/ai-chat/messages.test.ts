import { describe, expect, it } from 'vitest';
import type { ChatMessageItem } from '@/api/generated';
import { appendDelta, fresher, mergeLatest, prependOlder, upsertMessages } from './messages';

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
const page = (seqs: number[], hasMore = false) => ({
  items: seqs.map((seq) => message(seq)),
  hasMore,
});
const seqs = (items: ChatMessageItem[]) => items.map((item) => item.seq);

describe('appendDelta', () => {
  it('nối đúng chỗ, bỏ đoạn đã có, báo thiếu khi hụt đoạn trước', () => {
    expect(appendDelta('Xin ', 4, 'chào')).toBe('Xin chào');
    expect(appendDelta('Xin chào', 4, 'chào')).toBe('Xin chào');
    expect(appendDelta('Xin ch', 4, 'chào')).toBe('Xin chào');
    expect(appendDelta('Xin', 10, 'bạn')).toBeNull();
  });
});

describe('fresher', () => {
  const streaming = (content: string) => message(2, { status: 'STREAMING', content });

  it('phản hồi tới muộn không kéo lùi chữ đã hiện', () => {
    expect(fresher(streaming('Xin chào'), streaming('Xin')).content).toBe('Xin chào');
    expect(fresher(streaming('Xin'), streaming('Xin chào')).content).toBe('Xin chào');
    expect(fresher(message(2), streaming('')).status).toBe('DONE');
  });

  it('câu lỗi được chạy lại khi bấm Thử lại; bản đã xong luôn được nhận', () => {
    expect(fresher(message(2, { status: 'FAILED' }), streaming('')).status).toBe('STREAMING');
    expect(fresher(streaming('dài hơn hẳn'), message(2)).content).toBe('tin 2');
  });
});

describe('ghép trang tin nhắn', () => {
  it('tải lại trang mới nhất vẫn giữ tin cũ đã cuộn xem', () => {
    const merged = mergeLatest(page([1, 2, 3, 4]), page([3, 4, 5, 6], true));
    expect(seqs(merged.items)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(merged.hasMore).toBe(false);
  });

  it('thiếu khúc giữa thì bắt đầu lại từ trang mới', () => {
    const merged = mergeLatest(page([1, 2]), page([9, 10], true));
    expect(seqs(merged.items)).toEqual([9, 10]);
    expect(merged.hasMore).toBe(true);
  });

  it('phản hồi cũ không làm mất tin vừa gửi', () => {
    expect(seqs(mergeLatest(page([1, 2]), page([])).items)).toEqual([1, 2]);
    expect(seqs(mergeLatest(page([1, 2, 3, 4]), page([1, 2])).items)).toEqual([1, 2, 3, 4]);
  });

  it('thêm tin cũ vào đầu, không lặp', () => {
    const merged = prependOlder(page([3, 4], true), page([1, 2, 3]));
    expect(seqs(merged.items)).toEqual([1, 2, 3, 4]);
    expect(merged.hasMore).toBe(false);
  });

  it('thêm hoặc thay tin theo id, xếp theo thứ tự', () => {
    const items = upsertMessages(page([1, 4]).items, [message(3), message(4, { content: 'mới' })]);
    expect(seqs(items)).toEqual([1, 3, 4]);
    expect(items[2].content).toBe('mới');
  });
});

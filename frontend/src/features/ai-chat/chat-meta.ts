import type { AiQuota, ChatConversationDetail } from '@/api/generated';
import { NEW_CHAT } from '@/store/slice/ai-chat-slice';
import { msg, t } from '@/i18n';
import { currentLocale } from '@/i18n/format';

export const ASSISTANT_PATH = '/app/assistant';
export const assistantPath = (conversationId: string | null) =>
  `${ASSISTANT_PATH}/${conversationId ?? NEW_CHAT}`;

/** Khớp MAX_MESSAGE_LENGTH, MAX_TITLE_LENGTH ở backend */
export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_TITLE_LENGTH = 100;

export const NEW_CHAT_TITLE = msg('Hội thoại mới');

/** Câu gợi ý viết sẵn khi hội thoại còn trống: bấm là gửi, tính một lượt như tự gõ */
export function suggestionsFor(conversation: ChatConversationDetail | null): string[] {
  const question = conversation?.question;
  if (!question) {
    return [
      t('Khi nào dùng despite và although?'),
      t('Mẹo làm Part 7 kịp giờ'),
      t('Phân biệt thì hiện tại hoàn thành và quá khứ đơn'),
      t('Cách luyện nghe Part 3 hiệu quả'),
    ];
  }
  if (question.skill === 'WRITING') {
    return [
      t('Bài này cần sửa gì?'),
      t('Viết lại giúp mình cho tốt hơn'),
      t('Gợi ý từ vựng hay cho đề này'),
    ];
  }
  // Part 1 là đọc thành tiếng: không có câu trả lời để viết lại
  if (question.skill === 'SPEAKING' && question.part === 1) {
    return [
      t('Bài này cần sửa gì?'),
      t('Nên ngắt nghỉ và nhấn giọng thế nào?'),
      t('Từ nào trong đoạn dễ đọc sai?'),
    ];
  }
  if (question.skill === 'SPEAKING') {
    return [
      t('Bài này cần sửa gì?'),
      t('Viết lại giúp mình cho tốt hơn'),
      t('Nên trả lời theo bố cục nào?'),
    ];
  }
  return conversation.answeredWrong
    ? [t('Vì sao mình sai câu này?'), t('Bẫy ở đâu?'), t('Từ vựng cần nhớ trong câu này')]
    : [
        t('Vì sao đáp án này đúng?'),
        t('Vì sao các đáp án khác sai?'),
        t('Từ vựng cần nhớ trong câu này'),
      ];
}

/** "Còn 27/30 lượt hôm nay"; hết lượt thì báo giờ có lượt mới */
export function quotaText({ remaining, limit, resetAt }: AiQuota): string {
  if (remaining > 0) return t('Còn {{remaining}}/{{limit}} lượt hôm nay', { remaining, limit });
  const time = new Date(resetAt).toLocaleTimeString(currentLocale(), {
    hour: '2-digit',
    minute: '2-digit',
  });
  return t('Hết lượt hôm nay, có lượt mới lúc {{time}}', { time });
}

/** Chữ để dán ra ngoài: bỏ dấu in đậm, in nghiêng, trích dẫn của Markdown */
export function plainText(markdown: string): string {
  return markdown
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?![*\w])/g, '$1$2')
    .replace(/^>\s?/gm, '')
    .replace(/^(\s*)[*-]\s+/gm, '$1• ');
}

/** crypto.randomUUID chỉ có ở https và localhost; mở bằng địa chỉ IP trong mạng thì tự ghép */
export function newClientId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [8, 12, 16, 20].reduceRight((id, at) => `${id.slice(0, at)}-${id.slice(at)}`, hex);
}

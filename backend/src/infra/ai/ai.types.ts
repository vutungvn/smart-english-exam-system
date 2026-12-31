import type { z } from 'zod';
import type { AiFeature } from '../../generated/prisma/enums.js';

/** Ảnh hoặc âm thanh gửi kèm prompt */
export interface AiAttachment {
  mimeType: string;
  data: Buffer;
}

/** Một lần gọi model: provider chỉ lo gửi và nhận, không biết hạn mức, thử lại */
export interface AiProviderRequest {
  model: string;
  systemInstruction: string;
  prompt: string;
  attachments: AiAttachment[];
  /** JSON Schema của kết quả (sinh từ Zod), ép model trả đúng cấu trúc */
  jsonSchema: unknown;
  temperature: number;
  /** FakeAiProvider trả kết quả này thay cho model thật */
  fake: () => unknown;
}

export interface AiProviderResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

/** Số chiều của vector, khớp cột knowledge_chunks.embedding vector(768) */
export const EMBEDDING_DIMENSIONS = 768;

export interface AiEmbedItem {
  /** Tên tài liệu, chỉ dùng khi kind = document */
  title?: string;
  text: string;
}

export interface AiEmbedRequest {
  /** document: đoạn trong kho kiến thức; query: câu hỏi dùng để tìm */
  kind: 'document' | 'query';
  items: AiEmbedItem[];
  /** Chỉ gọi khi tổng số đoạn trong ngày chưa vượt mức này (mặc định: hết hạn mức chung) */
  dailyCap?: number;
  /** Người dùng gây ra lượt gọi; null khi hệ thống tự gọi */
  userId: string | null;
}

export interface AiGenerateRequest<T> {
  feature: AiFeature;
  /** Người dùng gây ra lượt gọi; null khi hệ thống tự gọi */
  userId: string | null;
  /** Lượt mỗi ngày của người dùng cho tính năng này; không có thì chỉ tính ngân sách chung */
  userDailyLimit?: number;
  /**
   * Tính năng chỉ được gọi khi tổng lượt trong ngày còn dưới phần trăm này của ngân sách chung
   * (0–100, số nguyên), mặc định 100
   */
  budgetPercent?: number;
  schema: z.ZodType<T>;
  systemInstruction: string;
  prompt: string;
  attachments?: AiAttachment[];
  /** Thấp để kết quả ổn định, mặc định 0.2 */
  temperature?: number;
  /** Kết quả mẫu khi chưa có GEMINI_API_KEY */
  fake: () => T;
}

export interface AiGenerateResult<T> {
  data: T;
  /** Model đã trả kết quả (model chính, model dự phòng hoặc "fake") */
  model: string;
}

/** Một tin trong hội thoại gửi cho model */
export interface AiChatTurn {
  role: 'user' | 'model';
  text: string;
}

/** Một đoạn của câu trả lời; số token là tổng tới lúc đó, thường chỉ có ở đoạn cuối */
export interface AiStreamChunk {
  text: string;
  inputTokens?: number;
  outputTokens?: number;
  /** Model dừng vì chạm giới hạn độ dài hoặc bộ lọc nội dung, câu trả lời chưa trọn vẹn */
  truncated?: boolean;
}

export interface AiProviderStreamRequest {
  model: string;
  systemInstruction: string;
  /** Cũ trước, mới sau; tin cuối là của người dùng */
  messages: AiChatTurn[];
  /** Gửi kèm tin cuối */
  attachments: AiAttachment[];
  temperature: number;
  maxOutputTokens: number;
  signal: AbortSignal;
  fake: () => string;
}

export interface AiQuotaScope {
  feature: AiFeature;
  /** Người dùng gây ra lượt gọi; null khi hệ thống tự gọi */
  userId: string | null;
  userDailyLimit?: number;
  budgetPercent?: number;
}

/** Lượt đã giữ trước khi gọi AI; trả lại nhiều lần cũng chỉ tính một */
export interface AiReservation {
  release(): Promise<void>;
}

export interface AiStreamRequest extends Pick<AiQuotaScope, 'feature' | 'userId'> {
  systemInstruction: string;
  messages: AiChatTurn[];
  attachments?: AiAttachment[];
  temperature?: number;
  maxOutputTokens?: number;
  /** Hủy từ bên ngoài: người dùng bấm dừng, bắt đầu thi, tắt máy chủ */
  signal: AbortSignal;
  /** Gọi với từng đoạn chữ, theo đúng thứ tự */
  onText: (text: string) => void;
  /** Câu trả lời mẫu khi chưa có GEMINI_API_KEY */
  fake: () => string;
}

export interface AiStreamResult {
  /** done: trọn vẹn · stopped: bị hủy từ bên ngoài · incomplete: lỗi hoặc bị cắt khi đã có chữ */
  status: 'done' | 'stopped' | 'incomplete';
  text: string;
  /** Model đã trả lời; null khi bị hủy trước lúc gọi */
  model: string | null;
}

export interface AiQuotaStatus {
  limit: number;
  used: number;
  remaining: number;
  /** Lúc có lượt mới */
  resetAt: Date;
}

/** Lượt AI hôm nay của cả hệ thống (ngày theo giờ Thái Bình Dương) */
export interface AiTodayUsage {
  /** Tổng lượt đã dùng (yêu cầu thành công) */
  used: number;
  /** Lượt đã dùng của từng tính năng, cộng lại bằng used */
  byFeature: Record<AiFeature, number>;
  /** Số đoạn đã tạo vector (kho kiến thức): model, hạn mức riêng nên không nằm trong used */
  embedding: { used: number; limit: number };
  /** Lúc bộ đếm về 0 */
  resetAt: Date;
}

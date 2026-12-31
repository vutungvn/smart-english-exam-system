import type {
  AiEmbedRequest,
  AiProviderRequest,
  AiProviderResponse,
  AiProviderStreamRequest,
  AiStreamChunk,
} from './ai.types.js';

/**
 * Lỗi khi gọi model. status là mã HTTP Google trả về; không có status thì là quá thời gian chờ
 * (timedOut) hoặc đứt kết nối
 */
export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly timedOut = false,
  ) {
    super(message);
  }

  /** Mã ghi vào ai_usage_logs */
  get code(): string {
    if (this.status) return String(this.status);
    return this.timedOut ? 'TIMEOUT' : 'NETWORK';
  }
}

/**
 * Nơi gọi model AI (D28, Mục 7.4). Nghiệp vụ không dùng trực tiếp mà đi qua AiGateway.
 * Dùng abstract class (không dùng interface) để làm token inject được trong Nest, giống StorageService
 */
export abstract class AiProvider {
  /** Các model thử lần lượt: model chính trước, model dự phòng sau */
  abstract readonly models: readonly string[];

  abstract readonly embeddingModel: string;

  abstract generateJson(request: AiProviderRequest): Promise<AiProviderResponse>;

  /** Câu trả lời theo từng đoạn; request.signal hủy thì ngừng đọc */
  abstract streamText(request: AiProviderStreamRequest): AsyncIterable<AiStreamChunk>;

  /** Một vector đã chuẩn hóa cho mỗi mục, đúng thứ tự đầu vào */
  abstract embed(request: Pick<AiEmbedRequest, 'kind' | 'items'>): Promise<number[][]>;
}

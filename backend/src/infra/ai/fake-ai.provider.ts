import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { AiProvider } from './ai-provider.js';
import {
  EMBEDDING_DIMENSIONS,
  type AiEmbedRequest,
  type AiProviderRequest,
  type AiProviderResponse,
  type AiProviderStreamRequest,
  type AiStreamChunk,
} from './ai.types.js';

export const FAKE_MODEL = 'fake';
/** Độ trễ giữa hai từ, để thấy chữ hiện dần và kịp bấm dừng khi thử */
const WORD_DELAY_MS = 20;

/**
 * Vector mẫu: mỗi từ cộng 1 vào một chiều chọn theo mã băm, rồi đưa về độ dài 1. Hai đoạn càng nhiều
 * từ chung thì càng gần nhau, đủ để thử tìm kiếm mà không gọi Google
 */
function fakeVector(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? ['']) {
    const index = createHash('md5').update(word).digest().readUInt32BE(0) % EMBEDDING_DIMENSIONS;
    vector[index] += 1;
  }
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
}

/** Dùng khi chưa có GEMINI_API_KEY và khi chạy test: trả kết quả mẫu của từng tính năng, không gọi Google */
export class FakeAiProvider extends AiProvider {
  readonly models = [FAKE_MODEL];
  readonly embeddingModel = FAKE_MODEL;

  generateJson(request: AiProviderRequest): Promise<AiProviderResponse> {
    return Promise.resolve({
      text: JSON.stringify(request.fake()),
      inputTokens: 0,
      outputTokens: 0,
    });
  }

  async *streamText(request: AiProviderStreamRequest): AsyncIterable<AiStreamChunk> {
    for (const text of request.fake().match(/\S+\s*/g) ?? []) {
      await sleep(WORD_DELAY_MS);
      if (request.signal.aborted) return;
      yield { text };
    }
  }

  embed({ items }: Pick<AiEmbedRequest, 'kind' | 'items'>): Promise<number[][]> {
    return Promise.resolve(items.map((item) => fakeVector(`${item.title ?? ''} ${item.text}`)));
  }
}

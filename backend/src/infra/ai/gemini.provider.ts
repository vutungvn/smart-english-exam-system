import { ApiError, GoogleGenAI, type Part } from '@google/genai';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema.js';
import { AiProvider, AiProviderError } from './ai-provider.js';
import {
  EMBEDDING_DIMENSIONS,
  type AiEmbedRequest,
  type AiProviderRequest,
  type AiProviderResponse,
} from './ai.types.js';

/** Thời gian chờ tối đa một lần gọi */
const CALL_TIMEOUT_MS = 30_000;

function toProviderError(error: unknown): AiProviderError {
  if (error instanceof ApiError) return new AiProviderError(error.message, error.status);
  return new AiProviderError(error instanceof Error ? error.message : 'Lỗi không xác định');
}

/** Gọi Gemini qua @google/genai, trả JSON theo responseJsonSchema (structured output) */
export class GeminiProvider extends AiProvider {
  readonly models: readonly string[];
  readonly embeddingModel: string;
  private readonly client: GoogleGenAI;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.client = new GoogleGenAI({
      apiKey: config.get('GEMINI_API_KEY', { infer: true }),
      httpOptions: { timeout: CALL_TIMEOUT_MS },
    });
    const fallback = config.get('GEMINI_FALLBACK_MODEL', { infer: true });
    this.models = [config.get('GEMINI_MODEL', { infer: true }), ...(fallback ? [fallback] : [])];
    this.embeddingModel = config.get('GEMINI_EMBEDDING_MODEL', { infer: true });
  }

  async generateJson(request: AiProviderRequest): Promise<AiProviderResponse> {
    const parts: Part[] = [
      { text: request.prompt },
      ...request.attachments.map((file) => ({
        inlineData: { mimeType: file.mimeType, data: file.data.toString('base64') },
      })),
    ];

    try {
      const response = await this.client.models.generateContent({
        model: request.model,
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction: request.systemInstruction,
          temperature: request.temperature,
          responseMimeType: 'application/json',
          responseJsonSchema: request.jsonSchema,
        },
      });
      const usage = response.usageMetadata;
      return {
        text: response.text ?? '',
        inputTokens: usage?.promptTokenCount ?? 0,
        // Token "suy nghĩ" tính tiền như token đầu ra
        outputTokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
      };
    } catch (error) {
      throw toProviderError(error);
    }
  }

  async embed({ kind, items }: Pick<AiEmbedRequest, 'kind' | 'items'>): Promise<number[][]> {
    // gemini-embedding-2 không có taskType: mục đích ghi ngay trong nội dung, theo mẫu của Google
    const texts = items.map((item) =>
      kind === 'query'
        ? `task: question answering | query: ${item.text}`
        : `title: ${item.title ?? 'none'} | text: ${item.text}`,
    );
    try {
      const response = await this.client.models.embedContent({
        model: this.embeddingModel,
        // Mỗi mục là một Content riêng; truyền mảng chuỗi thì model gộp tất cả thành một vector
        contents: texts.map((text) => ({ role: 'user', parts: [{ text }] })),
        config: { outputDimensionality: EMBEDDING_DIMENSIONS },
      });
      return (response.embeddings ?? []).map((embedding) => embedding.values ?? []);
    } catch (error) {
      throw toProviderError(error);
    }
  }
}

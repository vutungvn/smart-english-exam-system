import { Logger } from '@nestjs/common';
import type { AiAttachment } from '../../infra/ai/ai.types.js';
import type { StorageService } from '../../infra/storage/storage.service.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const logger = new Logger('QuestionImage');

/** Ảnh của câu (Part 1) hoặc của nhóm để gửi kèm cho AI; không đọc được thì gọi AI không kèm ảnh */
export async function loadQuestionImage(
  storage: StorageService,
  question: { imageKey: string | null; group: { imageKey: string | null } | null },
): Promise<AiAttachment | null> {
  const key = question.imageKey ?? question.group?.imageKey;
  if (!key) return null;
  try {
    const object = await storage.get(key);
    if (!object) return null;
    if ((object.contentLength ?? 0) > MAX_IMAGE_BYTES) {
      object.body.destroy();
      return null;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of object.body) chunks.push(chunk as Buffer);
    return { mimeType: object.contentType ?? 'image/jpeg', data: Buffer.concat(chunks) };
  } catch (error) {
    logger.warn(`Không đọc được ảnh ${key}: ${(error as Error).message}`);
    return null;
  }
}

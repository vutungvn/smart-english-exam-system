import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { fieldError } from '../../common/errors/field-error.js';
import type { InMemoryFile } from '../../common/types/in-memory-file.js';
import { uploadedFileName } from '../../common/utils/uploaded-file-name.js';
import { StorageService } from '../../infra/storage/storage.service.js';
import {
  TEACHER_CREDENTIAL_KEY_PREFIX,
  TEACHER_CREDENTIAL_TYPES,
  type TeacherCredentialExt,
} from '../media/media.constants.js';
import {
  CREDENTIAL_LIMITS,
  CREDENTIALS_FIELD,
  sniffCredential,
  type CredentialFile,
} from './teacher-credentials.js';

const MB = 1024 * 1024;

/** Lưu và dọn tệp minh chứng của hồ sơ giáo viên trong kho (bucket riêng tư) */
@Injectable()
export class TeacherCredentialsService {
  private readonly logger = new Logger(TeacherCredentialsService.name);

  constructor(private readonly storage: StorageService) {}

  /**
   * Kiểm tra hết các tệp rồi mới lưu: một tệp sai thì không tệp nào được lưu. Lưu dở chừng mà kho
   * lỗi thì dọn các tệp đã lưu. Trả về danh sách để ghi vào hồ sơ; bên gọi ghi DB lỗi thì gọi
   * removeQuietly để không để lại tệp mồ côi
   */
  async store(files: InMemoryFile[]): Promise<CredentialFile[]> {
    if (files.length > CREDENTIAL_LIMITS.maxFiles) {
      throw fieldError(CREDENTIALS_FIELD, `Tối đa ${CREDENTIAL_LIMITS.maxFiles} tệp minh chứng`);
    }

    const checked: { file: InMemoryFile; name: string; ext: TeacherCredentialExt }[] = [];
    for (const file of files) {
      const name = uploadedFileName(file.originalname, 'minh-chung');
      if (file.size > CREDENTIAL_LIMITS.maxBytes) {
        throw fieldError(
          CREDENTIALS_FIELD,
          `Tệp "${name}" vượt quá ${CREDENTIAL_LIMITS.maxBytes / MB} MB`,
        );
      }
      const ext = await sniffCredential(file.buffer);
      if (!ext) {
        throw fieldError(
          CREDENTIALS_FIELD,
          `Tệp "${name}" phải là PDF, JPG hoặc PNG (kiểm tra theo nội dung, đổi đuôi tệp không được)`,
        );
      }
      checked.push({ file, name, ext });
    }

    const stored: CredentialFile[] = [];
    try {
      for (const { file, name, ext } of checked) {
        const key = `${TEACHER_CREDENTIAL_KEY_PREFIX}${randomUUID()}.${ext}`;
        const contentType = TEACHER_CREDENTIAL_TYPES[ext];
        await this.storage.save(key, file.buffer, { contentType });
        stored.push({ key, name, contentType, size: file.size });
      }
    } catch (error) {
      await this.removeQuietly(stored);
      throw error;
    }
    return stored;
  }

  // Dọn tệp là việc phụ: lỗi thì ghi log, không che mất lỗi chính
  async removeQuietly(files: CredentialFile[]): Promise<void> {
    for (const { key } of files) {
      try {
        await this.storage.delete(key);
      } catch {
        this.logger.warn(`Không xóa được tệp ${key}, cần dọn tay`);
      }
    }
  }
}

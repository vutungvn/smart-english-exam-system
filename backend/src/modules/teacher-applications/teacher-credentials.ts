import { fileTypeFromBuffer } from 'file-type';
import type { TeacherCredentialExt } from '../media/media.constants.js';

/**
 * Quy tắc tệp minh chứng của hồ sơ giáo viên, dùng chung cho đăng ký và gửi lại hồ sơ:
 * không bắt buộc, tối đa 3 tệp PDF/JPG/PNG, mỗi tệp tối đa 5 MB
 */

const MB = 1024 * 1024;

export const CREDENTIAL_LIMITS = {
  maxFiles: 3,
  maxBytes: 5 * MB,
} as const;

/** Tên trường multipart chứa các tệp minh chứng */
export const CREDENTIALS_FIELD = 'credentials';

/** Một tệp minh chứng lưu trong teacher_applications.credential_files (JSONB) */
// type (không dùng interface) để gán thẳng được vào cột Json của Prisma
export type CredentialFile = {
  /** Key trong kho: teacher-credentials/<uuid>.<đuôi> */
  key: string;
  /** Tên tệp gốc người dùng tải lên, chỉ để hiển thị */
  name: string;
  contentType: string;
  size: number;
};

/** Tên trường multipart liệt kê các tệp của lần gửi trước muốn giữ lại khi gửi lại hồ sơ */
export const KEEP_FILES_FIELD = 'keepFileIds';

/**
 * Mã của một tệp minh chứng: phần uuid trong key (teacher-credentials/<uuid>.<đuôi>). Trả cho người
 * xem thay vì key, để chọn tệp giữ lại khi gửi lại hồ sơ
 */
export function credentialFileId(key: string): string {
  return key.slice(key.lastIndexOf('/') + 1).split('.')[0];
}

/** Định dạng nhận được, nhận dạng theo NỘI DUNG tệp (không tin đuôi tệp hay Content-Type) */
const SNIFFED: Record<string, TeacherCredentialExt> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

/** null khi nội dung không phải PDF, JPG hay PNG */
export async function sniffCredential(data: Uint8Array): Promise<TeacherCredentialExt | null> {
  return SNIFFED[(await fileTypeFromBuffer(data))?.mime ?? ''] ?? null;
}

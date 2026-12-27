import { formatFileSize } from '@/features/profile/avatar';
import { t } from '@/i18n';

/**
 * Tệp minh chứng khi đăng ký giáo viên. Khớp giới hạn backend (teacher-applications/teacher-credentials.ts):
 * kiểm tra trước để khỏi gửi rồi mới bị từ chối. Backend vẫn nhận dạng lại theo nội dung tệp.
 */
const MB = 1024 * 1024;

export const CREDENTIAL_LIMITS = { maxFiles: 3, maxBytes: 5 * MB } as const;

export const CREDENTIAL_ACCEPT = 'application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png';

export const CREDENTIAL_HINT = `PDF, JPG hoặc PNG · tối đa ${CREDENTIAL_LIMITS.maxFiles} tệp, mỗi tệp ${CREDENTIAL_LIMITS.maxBytes / MB} MB`;

const TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const EXTENSIONS = /\.(pdf|jpe?g|png)$/i;

/** Thông báo lỗi nếu tệp sai loại hoặc quá lớn, null nếu hợp lệ */
export function validateCredentialFile(file: File): string | null {
  // Một số máy để trống file.type: chấp nhận khi đúng loại hoặc đúng đuôi
  if (!TYPES.includes(file.type) && !EXTENSIONS.test(file.name)) {
    return t('Tệp "{{name}}" phải là PDF, JPG hoặc PNG.', { name: file.name });
  }
  if (file.size > CREDENTIAL_LIMITS.maxBytes) {
    return t('Tệp "{{name}}" nặng {{size}}, vượt quá {{maxBytes}} MB.', {
      name: file.name,
      size: formatFileSize(file.size),
      maxBytes: CREDENTIAL_LIMITS.maxBytes / MB,
    });
  }
  return null;
}

/**
 * Thêm các tệp vừa chọn vào danh sách đang có: bỏ tệp sai, tệp trùng (cùng tên và dung lượng) và
 * phần vượt quá số tệp tối đa. Trả về danh sách mới và lỗi đầu tiên gặp phải (null nếu không có).
 * `max`: số tệp mới còn được thêm (gửi lại hồ sơ: 3 trừ số tệp cũ giữ lại)
 */
export function addCredentialFiles(
  current: File[],
  picked: File[],
  max: number = CREDENTIAL_LIMITS.maxFiles,
): { files: File[]; error: string | null } {
  const files = [...current];
  let error: string | null = null;
  for (const file of picked) {
    const problem = validateCredentialFile(file);
    if (problem) {
      error ??= problem;
      continue;
    }
    if (files.some((item) => item.name === file.name && item.size === file.size)) continue;
    if (files.length >= max) {
      error ??= t('Chỉ gửi kèm tối đa {{maxFiles}} tệp minh chứng.', {
        maxFiles: CREDENTIAL_LIMITS.maxFiles,
      });
      break;
    }
    files.push(file);
  }
  return { files, error };
}

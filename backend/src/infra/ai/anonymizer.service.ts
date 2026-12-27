import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const EMAIL = /[^\s@"]+@[^\s@"]+\.[^\s@"]+/;
/** Email trong câu người dùng gõ: không ăn cả dấu câu đứng liền sau */
const TYPED_EMAIL = /[^\s@"<>(),;:]+@[^\s@"<>(),;:]+\.[\p{L}\d]+/gu;
/** Số điện thoại Việt Nam: 0 hoặc +84, rồi 8–10 chữ số, có thể cách bằng dấu cách, chấm, gạch */
const PHONE = /(?<![\d.])(?:\+?84|0)(?:[\s.-]?\d){8,10}(?!\d)/g;

/** Danh sách mã tạm và cách đổi qua lại với giá trị thật */
export interface Pseudonyms<T> {
  /** Theo thứ tự đầu vào: W1, W2… */
  codes: string[];
  /** Mã tạm → giá trị thật */
  resolve(code: string): T | undefined;
}

/**
 * Ẩn danh hóa dữ liệu gửi AI (CLAUDE.md, Ke_hoach Mục 7.4): gói Free của Gemini được Google dùng dữ
 * liệu gửi lên, nên không gửi tên, email, id thật. Nghiệp vụ tự chọn trường cần gửi (chỉ số liệu),
 * đổi tham chiếu sang mã tạm bằng pseudonymize, rồi gọi assertAnonymous ngay trước khi gửi
 */
@Injectable()
export class AnonymizerService {
  /** Đặt mã tạm theo thứ tự (prefix + số thứ tự từ 1) cho các giá trị cần tham chiếu */
  pseudonymize<T>(items: readonly T[], prefix: string): Pseudonyms<T> {
    const codes = items.map((_, index) => `${prefix}${index + 1}`);
    const byCode = new Map(codes.map((code, index) => [code, items[index]]));
    return { codes, resolve: (code) => byCode.get(code) };
  }

  /** Che email, số điện thoại, mã định danh trong nội dung người dùng tự gõ, giữ nguyên phần còn lại */
  maskContacts(text: string): string {
    return text
      .replace(TYPED_EMAIL, '[email]')
      .replace(new RegExp(UUID, 'gi'), '[mã]')
      .replace(PHONE, '[số điện thoại]');
  }

  /**
   * Chặn gửi khi nội dung còn định danh: UUID (mã người dùng, bài làm, chủ đề…), email, hoặc giá trị
   * cụ thể truyền vào (tên học viên…). Lỗi lập trình nên ném AI_UNAVAILABLE, không lộ nội dung ra log
   */
  assertAnonymous(content: string, identifiers: readonly string[] = []): void {
    const leaked =
      UUID.test(content) ||
      EMAIL.test(content) ||
      identifiers.some((value) => value.trim().length > 0 && content.includes(value));
    if (leaked) {
      throw new AppException(
        ErrorCode.AI_UNAVAILABLE,
        'Dữ liệu gửi AI còn thông tin định danh, đã chặn',
      );
    }
  }
}

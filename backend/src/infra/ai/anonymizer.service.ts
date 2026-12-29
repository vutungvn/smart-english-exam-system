import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const EMAIL = /[^\s@"]+@[^\s@"]+\.[^\s@"]+/;
/** Email trong câu người dùng gõ: không ăn cả dấu câu đứng liền sau */
const TYPED_EMAIL = /[^\s@"<>(),;:]+@[^\s@"<>(),;:]+\.[\p{L}\d]+/gu;
/** Số điện thoại Việt Nam: 0 hoặc +84, rồi 8–10 chữ số, có thể cách bằng dấu cách, chấm, gạch */
const PHONE = /(?<![\d.])(?:\+?84|0)(?:[\s.-]?\d){8,10}(?!\d)/g;

/** Câu tự giới thiệu, đứng ngay trước tên: "My name is …", "em tên là …" */
const INTRODUCTION =
  "(?:my name(?:'s| is)|call me|i am|i['’]m|this is|(?:tên (?:của )?)?(?:em|mình|tôi|tớ) (?:tên là|tên|là)|tên là)";

/** Bỏ dấu tiếng Việt, giữ nguyên số ký tự của chuỗi đã chuẩn hóa NFC */
function withoutAccents(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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
   * Che họ tên học viên trong nội dung tự do (bài viết, lời nói, tin nhắn): họ tên đầy đủ và hai từ
   * cuối ở bất kỳ đâu, có dấu hoặc không dấu; một từ của tên thì chỉ che khi đứng sau câu tự giới
   * thiệu và viết hoa, vì tên như "An", "Mai", "Long" cũng là từ thường gặp ("I am an engineer")
   */
  maskName(text: string, fullName: string): string {
    const words = fullName.normalize('NFC').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return text;
    const variants = (value: string) => [value, withoutAccents(value)];
    const pattern = (values: string[]) =>
      [...new Set(values)]
        .sort((a, b) => b.length - a.length)
        .map((value) => escapeRegExp(value).replace(/ /g, '\\s+'))
        .join('|');

    let masked = text.normalize('NFC');
    if (words.length > 1) {
      const names = pattern([words, words.slice(-2)].flatMap((part) => variants(part.join(' '))));
      masked = masked.replace(
        new RegExp(`(?<![\\p{L}\\p{N}])(?:${names})(?![\\p{L}\\p{N}])`, 'giu'),
        '[tên]',
      );
    }
    const single = pattern(
      words
        .flatMap(variants)
        .flatMap((word) => [word.charAt(0).toUpperCase() + word.slice(1), word.toUpperCase()]),
    );
    return masked.replace(
      new RegExp(
        `(?<![\\p{L}\\p{N}])((?i:${INTRODUCTION})\\s+)(?:${single})(?:\\s+(?:${single}))*(?![\\p{L}\\p{N}])`,
        'gu',
      ),
      '$1[tên]',
    );
  }

  /** Che mọi thông tin cá nhân trong nội dung học viên tự viết: liên hệ, mã định danh, rồi họ tên */
  maskPersonalData(text: string, fullName: string): string {
    return this.maskName(this.maskContacts(text), fullName);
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

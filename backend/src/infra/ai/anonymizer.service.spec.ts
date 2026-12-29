import { describe, expect, it } from 'vitest';
import { AnonymizerService } from './anonymizer.service.js';

const anonymizer = new AnonymizerService();

describe('AnonymizerService', () => {
  it('đặt mã tạm theo thứ tự và đổi ngược lại đúng giá trị', () => {
    const pseudonyms = anonymizer.pseudonymize(['a', 'b', 'c'], 'W');
    expect(pseudonyms.codes).toEqual(['W1', 'W2', 'W3']);
    expect(pseudonyms.resolve('W2')).toBe('b');
    expect(pseudonyms.resolve('W9')).toBeUndefined();
  });

  it('che email, số điện thoại, mã định danh trong câu hỏi, giữ nguyên phần còn lại', () => {
    expect(
      anonymizer.maskContacts(
        'Mình là a.b@example.com, gọi 0912 345 678 hoặc +84912345678, bài 0b6d3c8e-1f2a-4c5d-9e8f-123456789abc',
      ),
    ).toBe('Mình là [email], gọi [số điện thoại] hoặc [số điện thoại], bài [mã]');
    const question = 'Đề 2026 có 200 câu, giá $1,000.00, làm trong 120 phút?';
    expect(anonymizer.maskContacts(question)).toBe(question);
  });

  it('chặn nội dung có UUID, email hoặc định danh truyền vào', () => {
    const ok = JSON.stringify({ name: 'P5/P6 – Từ loại', rate: 60, code: 'W1' });
    expect(() => anonymizer.assertAnonymous(ok, ['Nguyễn Văn A'])).not.toThrow();
    expect(() =>
      anonymizer.assertAnonymous('{"topicId":"0b6d3c8e-1f2a-4c5d-9e8f-123456789abc"}'),
    ).toThrow();
    expect(() => anonymizer.assertAnonymous('liên hệ hocvien@example.com')).toThrow();
    expect(() => anonymizer.assertAnonymous('Học viên Nguyễn Văn A', ['Nguyễn Văn A'])).toThrow();
    expect(() => anonymizer.assertAnonymous('abc', ['  '])).not.toThrow();
  });

  it('bài viết: che cả liên hệ lẫn họ tên, giữ nguyên xuống dòng và phần còn lại', () => {
    const letter =
      'Dear Mr. Smith,\nPlease call me at 0912 345 678.\nBest regards,\nNguyen Thanh Mai\nmai@example.com';
    expect(anonymizer.maskPersonalData(letter, 'Nguyễn Thanh Mai')).toBe(
      'Dear Mr. Smith,\nPlease call me at [số điện thoại].\nBest regards,\n[tên]\n[email]',
    );
  });

  describe('maskName', () => {
    const mask = (text: string) => new AnonymizerService().maskName(text, 'Nguyễn Thanh Mai');

    it('che họ tên và hai từ cuối, có dấu hoặc không dấu, mọi kiểu chữ hoa', () => {
      expect(mask('Regards, Nguyễn Thanh Mai')).toBe('Regards, [tên]');
      expect(mask('Regards, nguyen thanh mai.')).toBe('Regards, [tên].');
      expect(mask('Thanh Mai, thưa cô')).toBe('[tên], thưa cô');
    });

    it('một từ của tên chỉ che sau câu tự giới thiệu', () => {
      expect(mask("Hello, my name is Mai and I'm 20.")).toBe("Hello, my name is [tên] and I'm 20.");
      expect(mask("Hi, I'm Mai Nguyen")).toBe("Hi, I'm [tên]");
      expect(mask('Em tên là Mai ạ')).toBe('Em tên là [tên] ạ');
      expect(mask('Sáng mai em thi, thanh toán là gì?')).toBe('Sáng mai em thi, thanh toán là gì?');
      expect(new AnonymizerService().maskName('I am an engineer. I am An.', 'Lê An')).toBe(
        'I am an engineer. I am [tên].',
      );
    });

    it('không che một phần của từ khác', () => {
      expect(mask('I am mailing the report')).toBe('I am mailing the report');
      expect(mask('')).toBe('');
      expect(new AnonymizerService().maskName('giữ nguyên', ' ')).toBe('giữ nguyên');
    });
  });
});

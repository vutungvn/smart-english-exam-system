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
});

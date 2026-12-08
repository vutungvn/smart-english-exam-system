import { describe, expect, it } from 'vitest';
import z from 'zod';
import { PASSWORD_RULES, STRONG_PASSWORD_REGEX } from './password-rules';
import { loginSchema, registerSchema, resetPasswordSchema } from './schemas';

/** Lỗi theo từng trường: { email: ['...'] }; rỗng khi hợp lệ */
function fieldErrors(schema: z.ZodType, input: unknown): Record<string, string[] | undefined> {
  const result = schema.safeParse(input);
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

const validRegister = {
  fullName: 'Nguyễn Văn A',
  email: 'a@example.com',
  password: 'Matkhau123',
  confirmPassword: 'Matkhau123',
  acceptTerms: true,
};

describe('loginSchema', () => {
  it('cắt khoảng trắng quanh email', () => {
    const result = loginSchema.safeParse({ email: '  a@example.com ', password: 'x' });
    expect(result.success).toBe(true);
    expect(result.data?.email).toBe('a@example.com');
  });

  it('báo lỗi khi bỏ trống email và mật khẩu', () => {
    expect(fieldErrors(loginSchema, { email: '', password: '' })).toEqual({
      email: ['Vui lòng nhập email'],
      password: ['Vui lòng nhập mật khẩu'],
    });
  });

  it('báo email sai định dạng', () => {
    expect(fieldErrors(loginSchema, { email: 'abc', password: 'x' }).email).toEqual([
      'Email không hợp lệ',
    ]);
  });
});

describe('registerSchema', () => {
  it('chấp nhận dữ liệu hợp lệ', () => {
    expect(registerSchema.safeParse(validRegister).success).toBe(true);
  });

  it('từ chối mật khẩu yếu (thiếu chữ hoa)', () => {
    const input = { ...validRegister, password: 'matkhau123', confirmPassword: 'matkhau123' };
    expect(fieldErrors(registerSchema, input).password).toEqual([
      'Mật khẩu chưa đáp ứng đủ các điều kiện',
    ]);
  });

  it('báo lỗi ở ô xác nhận khi hai mật khẩu khác nhau', () => {
    const input = { ...validRegister, confirmPassword: 'Matkhau124' };
    expect(fieldErrors(registerSchema, input).confirmPassword).toEqual([
      'Xác nhận mật khẩu không khớp',
    ]);
  });

  it('bắt buộc đồng ý điều khoản', () => {
    expect(
      fieldErrors(registerSchema, { ...validRegister, acceptTerms: false }).acceptTerms,
    ).toEqual(['Bạn cần đồng ý Điều khoản sử dụng và Chính sách xử lý dữ liệu cá nhân']);
  });

  it('họ tên sau khi cắt khoảng trắng phải từ 2 ký tự', () => {
    expect(fieldErrors(registerSchema, { ...validRegister, fullName: '  A  ' }).fullName).toEqual([
      'Họ tên dài từ 2 đến 100 ký tự',
    ]);
  });
});

describe('resetPasswordSchema', () => {
  it('báo lỗi khi xác nhận mật khẩu không khớp', () => {
    const input = { newPassword: 'Matkhau123', confirmPassword: 'Khac12345' };
    expect(fieldErrors(resetPasswordSchema, input).confirmPassword).toEqual([
      'Xác nhận mật khẩu không khớp',
    ]);
  });
});

describe('PASSWORD_RULES', () => {
  // Danh sách điều kiện hiện dưới ô mật khẩu phải khớp đúng regex dùng để validate
  it.each(['Matkhau123', 'matkhau123', 'MATKHAU123', 'Matkhauabc', 'Mk1', `Aa1${'x'.repeat(70)}`])(
    'đủ điều kiện hiển thị ⇔ khớp regex: %s',
    (password) => {
      const allRulesPass = PASSWORD_RULES.every((rule) => rule.test(password));
      expect(allRulesPass).toBe(STRONG_PASSWORD_REGEX.test(password));
    },
  );
});

import z from 'zod';
import { CREDENTIAL_LIMITS } from './credential-files';
import { STRONG_PASSWORD_REGEX } from './password-rules';

const emailField = z
  .string()
  .trim()
  .min(1, 'Vui lòng nhập email')
  .max(255, 'Email tối đa 255 ký tự')
  .pipe(z.email('Email không hợp lệ'));

const newPasswordField = z
  .string()
  .min(1, 'Vui lòng nhập mật khẩu')
  .regex(STRONG_PASSWORD_REGEX, 'Mật khẩu chưa đáp ứng đủ các điều kiện');

const confirmPasswordField = z.string().min(1, 'Vui lòng nhập lại mật khẩu');

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Vui lòng nhập mật khẩu').max(72, 'Mật khẩu tối đa 72 ký tự'),
});

// Các trường tài khoản dùng chung cho đăng ký học viên và giáo viên
const accountFields = {
  fullName: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập họ và tên')
    .min(2, 'Họ tên dài từ 2 đến 100 ký tự')
    .max(100, 'Họ tên dài từ 2 đến 100 ký tự'),
  email: emailField,
  password: newPasswordField,
  confirmPassword: confirmPasswordField,
  acceptTerms: z
    .boolean()
    .refine((v) => v, 'Bạn cần đồng ý Điều khoản sử dụng và Chính sách xử lý dữ liệu cá nhân'),
};

const passwordsMatch = (data: { password: string; confirmPassword: string }) =>
  data.password === data.confirmPassword;
const PASSWORD_MISMATCH = { path: ['confirmPassword'], error: 'Xác nhận mật khẩu không khớp' };

/** Đơn vị công tác, chuyên môn: khớp RegisterTeacherDto (2–255 ký tự sau khi cắt khoảng trắng) */
const profileField = (required: string, length: string) =>
  z.string().trim().min(1, required).min(2, length).max(255, length);

/** Các trường tài khoản trên form, dùng để gắn lỗi VALIDATION_ERROR của server */
export const ACCOUNT_FIELDS = [
  'fullName',
  'email',
  'password',
  'confirmPassword',
  'acceptTerms',
] as const;

export const registerSchema = z.object(accountFields).refine(passwordsMatch, PASSWORD_MISMATCH);

export const teacherRegisterSchema = z
  .object({
    ...accountFields,
    organization: profileField(
      'Vui lòng nhập đơn vị công tác',
      'Đơn vị công tác dài từ 2 đến 255 ký tự',
    ),
    specialization: profileField('Vui lòng nhập chuyên môn', 'Chuyên môn dài từ 2 đến 255 ký tự'),
    // Không bắt buộc; loại, dung lượng từng tệp kiểm tra lúc chọn (credential-files.ts)
    credentials: z
      .array(z.instanceof(File))
      .max(CREDENTIAL_LIMITS.maxFiles, `Tối đa ${CREDENTIAL_LIMITS.maxFiles} tệp minh chứng`),
  })
  .refine(passwordsMatch, PASSWORD_MISMATCH);

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z
  .object({
    newPassword: newPasswordField,
    confirmPassword: confirmPasswordField,
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Xác nhận mật khẩu không khớp',
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type TeacherRegisterValues = z.infer<typeof teacherRegisterSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

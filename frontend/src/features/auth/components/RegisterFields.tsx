import { useFormContext, useWatch } from 'react-hook-form';
import { CircleCheck, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { FieldError } from '@/components/form/FieldError';
import { FormField } from '@/components/form/FormField';
import { IconInput } from '@/components/form/IconInput';
import { PasswordInput } from '@/components/form/PasswordInput';
import { cn } from '@/lib/utils';
import type { RegisterValues } from '../schemas';
import { PasswordStrength } from './PasswordStrength';

/**
 * Họ tên, email, mật khẩu, xác nhận mật khẩu: dùng chung cho form đăng ký học viên và giáo viên.
 * Đặt trong <FormProvider>; form giáo viên có thêm trường nhưng vẫn chứa đủ các trường này
 */
export function AccountFields() {
  const {
    register,
    control,
    trigger,
    formState: { errors, touchedFields },
  } = useFormContext<RegisterValues>();
  // useWatch chỉ render lại phần này khi 2 ô mật khẩu đổi (thanh độ mạnh, icon khớp)
  const [password, confirmPassword] = useWatch({
    control,
    name: ['password', 'confirmPassword'],
  });
  const passwordsMatch = confirmPassword !== '' && password === confirmPassword;

  return (
    <>
      <FormField id="fullName" label="Họ và tên" required error={errors.fullName?.message}>
        <IconInput
          id="fullName"
          required
          icon={<UserRound />}
          autoComplete="name"
          placeholder="Nguyễn Văn A"
          className="not-tall:h-10"
          aria-invalid={!!errors.fullName}
          {...register('fullName')}
        />
      </FormField>

      <FormField
        id="email"
        label="Email"
        required
        error={errors.email?.message}
        hint={<span className="text-[11px] font-medium text-success">Nhận liên kết xác minh</span>}
      >
        <IconInput
          id="email"
          type="email"
          required
          icon={<Mail />}
          autoComplete="email"
          inputMode="email"
          placeholder="nguyenvana@example.com"
          className="not-tall:h-10"
          aria-invalid={!!errors.email}
          {...register('email')}
        />
      </FormField>

      <FormField id="password" label="Mật khẩu" required error={errors.password?.message}>
        <PasswordInput
          id="password"
          required
          autoComplete="new-password"
          placeholder="Tạo mật khẩu"
          className="not-tall:h-10"
          aria-invalid={!!errors.password}
          {...register('password', {
            // Sửa mật khẩu sau khi đã nhập ô xác nhận thì kiểm tra lại ô xác nhận
            onChange: () => {
              if (touchedFields.confirmPassword) void trigger('confirmPassword');
            },
          })}
        />
        <PasswordStrength value={password} compact />
      </FormField>

      <FormField
        id="confirmPassword"
        label="Xác nhận mật khẩu"
        required
        error={errors.confirmPassword?.message}
      >
        {/* Khớp thì đổi icon và viền sang xanh ngay trong ô, không đẩy bố cục */}
        <PasswordInput
          id="confirmPassword"
          required
          icon={passwordsMatch ? <CircleCheck className="text-success" /> : <LockKeyhole />}
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu"
          aria-describedby="confirmPassword-status"
          aria-invalid={!!errors.confirmPassword}
          className={cn(
            'not-tall:h-10',
            passwordsMatch &&
              'border-success focus-visible:border-success focus-visible:ring-success/20',
          )}
          {...register('confirmPassword')}
        />
        <span id="confirmPassword-status" aria-live="polite" className="sr-only">
          {passwordsMatch ? 'Mật khẩu trùng khớp' : ''}
        </span>
      </FormField>
    </>
  );
}

export function TermsField() {
  const {
    register,
    formState: { errors },
  } = useFormContext<RegisterValues>();

  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
        <input
          type="checkbox"
          required
          aria-invalid={!!errors.acceptTerms}
          className="mt-0.5 size-4 shrink-0 accent-primary"
          {...register('acceptTerms')}
        />
        <span>
          Tôi đồng ý với <span className="font-semibold text-primary">Điều khoản sử dụng</span> và{' '}
          <span className="font-semibold text-primary">Chính sách xử lý dữ liệu cá nhân</span>.
        </span>
      </label>
      <FieldError message={errors.acceptTerms?.message} />
    </div>
  );
}

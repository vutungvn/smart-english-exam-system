import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useLoginMutation } from '@/api/generated';
import { toApiError } from '@/api/errors';
import { FormAlert } from '@/components/form/FormAlert';
import { FormField } from '@/components/form/FormField';
import { IconInput } from '@/components/form/IconInput';
import { PasswordInput } from '@/components/form/PasswordInput';
import { SubmitButton } from '@/components/form/SubmitButton';
import { applyFieldErrors } from '@/lib/form-errors';
import { AuthCard } from '../components/AuthCard';
import { AuthHeader } from '../components/AuthHeader';
import { GoogleButton } from '../components/GoogleButton';
import { describeOAuthError, OAUTH_ERROR_PARAM } from '../oauth-errors';
import { loginSchema, type LoginValues } from '../schemas';
import { useAppDispatch } from '@/hooks/hooks';
import { sessionReceived } from '@/store/slice/auth-slice';
import {
  getChangePasswordPath,
  getUserHomePath,
  TEACHER_APPLICATION_PATH,
  type RedirectState,
} from '../home-path';
import { useTranslation } from '@/i18n';

// Màn Đăng nhập theo Stitch (project "Hệ thống luyện thi tiếng anh")
export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const oauthError = searchParams.get(OAUTH_ERROR_PARAM);
  const [login] = useLoginMutation();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });
  // type của lỗi root = error.code từ server, dùng để chọn nút hành động trong khung lỗi
  const formError = errors.root?.server;

  const onSubmit = async (values: LoginValues) => {
    try {
      const { data: session } = await login(values).unwrap();
      dispatch(sessionReceived(session));
      // Về trang đang định vào trước khi bị chuyển sang Đăng nhập, không có thì về trang chủ theo vai trò.
      // Tài khoản bị buộc đổi mật khẩu thì vào thẳng trang Đổi mật khẩu, giáo viên chưa được duyệt
      // thì vào trang trạng thái hồ sơ
      const from = (location.state as RedirectState | null)?.from;
      const { user } = session;
      const target = user.mustChangePassword
        ? getChangePasswordPath(user.role)
        : user.pendingApproval
          ? TEACHER_APPLICATION_PATH
          : (from ?? getUserHomePath(user));
      void navigate(target, { replace: true });
    } catch (error) {
      const apiError = toApiError(error);
      if (applyFieldErrors(apiError, setError, ['email', 'password'])) return;
      setError('root.server', { type: apiError.code, message: apiError.message });
    }
  };

  return (
    <>
      <AuthHeader
        badge={t('Luyện thi TOEIC 4 kỹ năng')}
        title={t('Đăng nhập tài khoản')}
        description={t('Chào mừng bạn trở lại Smart English Exam!')}
      >
        <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
          <ShieldCheck className="size-3.5 text-primary" />
          <span>{t('Tự động vào đúng khu vực theo tài khoản của bạn')}</span>
        </span>
      </AuthHeader>

      <AuthCard className="space-y-5">
        {/* Đăng nhập Google thất bại: backend đưa về /login?oauthError=<mã lỗi> */}
        {oauthError && (
          <FormAlert
            message={describeOAuthError(oauthError)}
            onClose={() =>
              setSearchParams(
                (params) => {
                  params.delete(OAUTH_ERROR_PARAM);
                  return params;
                },
                { replace: true },
              )
            }
          />
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField id="email" label="Email" required error={errors.email?.message}>
            <IconInput
              id="email"
              type="email"
              required
              icon={<Mail />}
              autoComplete="email"
              inputMode="email"
              placeholder="nguyenvana@example.com"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </FormField>

          <FormField
            id="password"
            label={t('Mật khẩu')}
            required
            error={errors.password?.message}
            hint={
              <Link
                to="/forgot-password"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition hover:text-brand hover:underline"
              >
                <KeyRound className="size-3" />
                {t('Quên mật khẩu?')}
              </Link>
            }
          >
            <PasswordInput
              id="password"
              required
              autoComplete="current-password"
              placeholder={t('Nhập mật khẩu')}
              aria-invalid={!!errors.password}
              {...register('password')}
            />
          </FormField>

          {formError?.message && (
            <FormAlert message={formError.message} onClose={() => clearErrors('root.server')}>
              {formError.type === 'AUTH_EMAIL_NOT_VERIFIED' ? (
                <Link
                  to="/register/check-email"
                  state={{ email: getValues('email').trim() }}
                  className="text-brand hover:underline"
                >
                  {t('Gửi lại email xác minh')}
                </Link>
              ) : formError.type === 'AUTH_INVALID_CREDENTIALS' ? (
                <Link to="/forgot-password" className="text-brand hover:underline">
                  {t('Khôi phục mật khẩu')}
                </Link>
              ) : null}
            </FormAlert>
          )}

          <SubmitButton loading={isSubmitting} className="mt-2">
            {t('Đăng nhập ngay')}
            <ArrowRight className="transition-transform group-hover/button:translate-x-1" />
          </SubmitButton>
        </form>

        <div className="flex items-center gap-3 py-1">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[11px] font-bold tracking-wider text-subtle/80 uppercase">
            {t('Hoặc đăng nhập với')}
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <GoogleButton />
      </AuthCard>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t('Chưa có tài khoản?')}{' '}
        <Link
          to="/register"
          className="font-bold text-primary transition hover:text-brand hover:underline"
        >
          {t('Đăng ký ngay')}
        </Link>
      </p>
    </>
  );
}

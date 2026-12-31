import { useNavigate } from 'react-router';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useRegisterMutation } from '@/api/generated';
import { FormAlert } from '@/components/form/FormAlert';
import { SubmitButton } from '@/components/form/SubmitButton';
import { applyFieldErrors } from '@/lib/form-errors';
import { ACCOUNT_FIELDS, registerSchema, type RegisterValues } from '../schemas';
import { AccountFields, TermsField } from './RegisterFields';
import { useTranslation } from '@/i18n';

export function StudentRegisterForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [registerAccount] = useRegisterMutation();
  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
    mode: 'onTouched',
  });
  const {
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = form;
  const formError = errors.root?.server;

  // Đăng ký thành công thì backend đã gửi thư xác minh tới Gmail → sang màn Kiểm tra hộp thư
  const onSubmit = async (values: RegisterValues) => {
    try {
      const { data } = await registerAccount(values).unwrap();
      void navigate('/register/check-email', { state: { email: data.email, justSent: true } });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === 'AUTH_EMAIL_ALREADY_EXISTS') {
        setError('email', { type: 'server', message: apiError.message }, { shouldFocus: true });
        return;
      }
      if (applyFieldErrors(apiError, setError, ACCOUNT_FIELDS)) return;
      setError('root.server', { type: apiError.code, message: apiError.message });
    }
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3 tall:gap-4">
        <AccountFields />
        <TermsField />

        {formError?.message && (
          <FormAlert message={formError.message} onClose={() => clearErrors('root.server')} />
        )}

        <SubmitButton loading={isSubmitting} className="mt-1">
          {t('Đăng ký tài khoản')}
          <ArrowRight className="transition-transform group-hover/button:translate-x-1" />
        </SubmitButton>
      </form>
    </FormProvider>
  );
}

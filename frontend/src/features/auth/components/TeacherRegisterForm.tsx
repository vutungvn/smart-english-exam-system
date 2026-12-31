import { useNavigate } from 'react-router';
import { Controller, FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, BookOpenCheck, Building2 } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useRegisterTeacherMutation } from '@/api/generated';
import { FormAlert } from '@/components/form/FormAlert';
import { FormField } from '@/components/form/FormField';
import { IconInput } from '@/components/form/IconInput';
import { SubmitButton } from '@/components/form/SubmitButton';
import { applyFieldErrors } from '@/lib/form-errors';
import { CREDENTIAL_LIMITS } from '../credential-files';
import { ACCOUNT_FIELDS, teacherRegisterSchema, type TeacherRegisterValues } from '../schemas';
import { CredentialFilesInput } from './CredentialFilesInput';
import { AccountFields, TermsField } from './RegisterFields';
import { useTranslation } from '@/i18n';

const TEACHER_FIELDS = [
  ...ACCOUNT_FIELDS,
  'organization',
  'specialization',
  'credentials',
] as const;

export function TeacherRegisterForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [registerTeacher] = useRegisterTeacherMutation();
  const form = useForm({
    resolver: zodResolver(teacherRegisterSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      organization: '',
      specialization: '',
      credentials: [],
      acceptTerms: false,
    },
    mode: 'onTouched',
  });
  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = form;
  const formError = errors.root?.server;

  // Đăng ký xong thì backend đã gửi thư xác minh → sang màn Kiểm tra hộp thư như học viên
  const onSubmit = async (values: TeacherRegisterValues) => {
    try {
      const { data } = await registerTeacher(values).unwrap();
      void navigate('/register/check-email', {
        state: { email: data.email, justSent: true, role: 'teacher' },
      });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === 'AUTH_EMAIL_ALREADY_EXISTS') {
        setError('email', { type: 'server', message: apiError.message }, { shouldFocus: true });
        return;
      }
      // multer chặn tệp quá dung lượng trước khi vào service (413), báo ngay ở ô tệp
      if (apiError.code === 'PAYLOAD_TOO_LARGE') {
        setError('credentials', {
          type: 'server',
          message: t('Mỗi tệp minh chứng tối đa {{maxBytes}} MB', {
            maxBytes: CREDENTIAL_LIMITS.maxBytes / 1024 / 1024,
          }),
        });
        return;
      }
      if (applyFieldErrors(apiError, setError, TEACHER_FIELDS)) return;
      setError('root.server', { type: apiError.code, message: apiError.message });
    }
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3 tall:gap-4">
        <AccountFields />

        <FormField
          id="organization"
          label={t('Đơn vị công tác')}
          required
          error={errors.organization?.message}
        >
          <IconInput
            id="organization"
            required
            icon={<Building2 />}
            autoComplete="organization"
            placeholder={t('Trung tâm Anh ngữ ABC')}
            className="not-tall:h-10"
            aria-invalid={!!errors.organization}
            {...register('organization')}
          />
        </FormField>

        <FormField
          id="specialization"
          label={t('Chuyên môn giảng dạy')}
          required
          error={errors.specialization?.message}
        >
          <IconInput
            id="specialization"
            required
            icon={<BookOpenCheck />}
            placeholder="TOEIC Listening & Reading"
            className="not-tall:h-10"
            aria-invalid={!!errors.specialization}
            {...register('specialization')}
          />
        </FormField>

        <FormField
          id="credentials"
          label={t('Minh chứng năng lực, chứng chỉ (không bắt buộc)')}
          error={errors.credentials?.message}
        >
          <Controller
            control={control}
            name="credentials"
            render={({ field }) => (
              <CredentialFilesInput
                id="credentials"
                value={field.value}
                onChange={field.onChange}
                onPickError={(message) =>
                  message
                    ? setError('credentials', { type: 'pick', message })
                    : clearErrors('credentials')
                }
                invalid={!!errors.credentials}
                disabled={isSubmitting}
              />
            )}
          />
        </FormField>

        <TermsField />

        {formError?.message && (
          <FormAlert message={formError.message} onClose={() => clearErrors('root.server')} />
        )}

        <SubmitButton loading={isSubmitting} className="mt-1">
          {t('Gửi hồ sơ đăng ký')}
          <ArrowRight className="transition-transform group-hover/button:translate-x-1" />
        </SubmitButton>
      </form>
    </FormProvider>
  );
}

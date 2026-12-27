import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { BookOpenCheck, Building2, FileImage, FileText, RotateCcw, Send, X } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useResubmitApplicationMutation, type MyTeacherApplication } from '@/api/generated';
import { FormAlert } from '@/components/form/FormAlert';
import { FormField } from '@/components/form/FormField';
import { IconInput } from '@/components/form/IconInput';
import { SubmitButton } from '@/components/form/SubmitButton';
import { Button } from '@/components/ui/button';
import { CredentialFilesInput } from '@/features/auth/components/CredentialFilesInput';
import { CREDENTIAL_LIMITS } from '@/features/auth/credential-files';
import { formatFileSize } from '@/features/profile/avatar';
import { applyFieldErrors } from '@/lib/form-errors';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n';

/** Khớp ResubmitApplicationDto (2–255 ký tự sau khi cắt khoảng trắng) */
const profileField = (required: string, length: string) =>
  z.string().trim().min(1, required).min(2, length).max(255, length);

const schema = z
  .object({
    organization: profileField(
      'Vui lòng nhập đơn vị công tác',
      'Đơn vị công tác dài từ 2 đến 255 ký tự',
    ),
    specialization: profileField('Vui lòng nhập chuyên môn', 'Chuyên môn dài từ 2 đến 255 ký tự'),
    keepFileIds: z.array(z.string()),
    credentials: z.array(z.instanceof(File)),
  })
  .refine(
    (values) => values.keepFileIds.length + values.credentials.length <= CREDENTIAL_LIMITS.maxFiles,
    {
      path: ['credentials'],
      error: `Tối đa ${CREDENTIAL_LIMITS.maxFiles} tệp minh chứng, tính cả tệp giữ lại`,
    },
  );
type Values = z.infer<typeof schema>;

const SERVER_FIELDS = ['organization', 'specialization', 'keepFileIds', 'credentials'] as const;

interface ResubmitFormProps {
  /** Lần gửi bị từ chối gần nhất: điền sẵn nội dung, tệp có thể giữ lại */
  rejected: MyTeacherApplication;
  onCancel: () => void;
  onDone: () => void;
  /** Đã có hồ sơ đang chờ (gửi ở tab khác): nơi gọi đóng form và tải lại */
  onStale: (message: string) => void;
}

/** Gửi lại hồ sơ sau khi bị từ chối: sửa đơn vị, chuyên môn; giữ/bỏ tệp cũ, thêm tệp mới */
export function ResubmitForm({ rejected, onCancel, onDone, onStale }: ResubmitFormProps) {
  const { t } = useTranslation();
  const [resubmit] = useResubmitApplicationMutation();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      organization: rejected.organization,
      specialization: rejected.specialization,
      keepFileIds: rejected.credentialFiles.map((file) => file.id),
      credentials: [],
    },
    mode: 'onTouched',
  });
  const keepFileIds = useWatch({ control, name: 'keepFileIds' });
  const credentials = useWatch({ control, name: 'credentials' });
  const slotsLeft = CREDENTIAL_LIMITS.maxFiles - keepFileIds.length;
  const full = keepFileIds.length + credentials.length >= CREDENTIAL_LIMITS.maxFiles;

  const toggleKeep = (id: string) => {
    const next = keepFileIds.includes(id)
      ? keepFileIds.filter((item) => item !== id)
      : // Giữ đúng thứ tự tệp như lần gửi trước
        rejected.credentialFiles
          .map((file) => file.id)
          .filter((item) => [...keepFileIds, id].includes(item));
    setValue('keepFileIds', next);
    clearErrors(['keepFileIds', 'credentials']);
  };

  const onSubmit = async (values: Values) => {
    try {
      await resubmit(values).unwrap();
      onDone();
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === 'TEACHER_APPLICATION_PENDING_EXISTS') {
        onStale(apiError.message);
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
      if (applyFieldErrors(apiError, setError, SERVER_FIELDS)) return;
      setError('root.server', { type: apiError.code, message: apiError.message });
    }
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-bold tracking-tight">{t('Gửi lại hồ sơ')}</h2>
        <p className="text-sm text-muted-foreground">
          {t(
            'Sửa thông tin và minh chứng theo góp ý của quản trị viên. Hồ sơ mới sẽ được xét lại từ đầu.',
          )}
        </p>
      </div>

      {rejected.rejectReason && (
        <div className="rounded-xl border border-destructive/20 bg-danger-soft px-4 py-3">
          <p className="text-[11px] font-bold tracking-wider text-on-danger-soft uppercase">
            {t('Lý do lần trước')}
          </p>
          <p className="mt-1 text-sm break-words whitespace-pre-line text-on-danger-soft">
            {rejected.rejectReason}
          </p>
        </div>
      )}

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
          aria-invalid={!!errors.specialization}
          {...register('specialization')}
        />
      </FormField>

      {rejected.credentialFiles.length > 0 && (
        <FormField
          id="keep-files"
          label={t('Tệp đã gửi lần trước')}
          error={errors.keepFileIds?.message}
        >
          <ul id="keep-files" className="flex flex-col gap-1.5">
            {rejected.credentialFiles.map((file) => {
              const kept = keepFileIds.includes(file.id);
              const Icon = file.contentType.startsWith('image/') ? FileImage : FileText;
              return (
                <li
                  key={file.id}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg border px-3 py-2',
                    kept
                      ? 'border-primary/15 bg-accent/50'
                      : 'border-dashed border-navy-muted bg-card',
                  )}
                >
                  <Icon className={cn('size-4 shrink-0', kept ? 'text-primary' : 'text-subtle')} />
                  <span className="min-w-0 flex-1">
                    <a
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        'block truncate text-xs font-semibold hover:underline',
                        kept ? 'text-foreground' : 'text-subtle line-through',
                      )}
                    >
                      {file.name}
                    </a>
                    <span className="block text-[11px] text-muted-foreground">
                      {kept ? formatFileSize(file.size) : t('Không gửi kèm lần này')}
                    </span>
                  </span>
                  {kept ? (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => toggleKeep(file.id)}
                      aria-label={t('Bỏ tệp {{name}}', { name: file.name })}
                      className="rounded-md p-1 text-subtle hover:bg-card hover:text-foreground disabled:opacity-40"
                    >
                      <X className="size-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      // Đã đủ 3 tệp (tính cả tệp mới chọn) thì không giữ lại thêm được
                      disabled={isSubmitting || full}
                      onClick={() => toggleKeep(file.id)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-accent disabled:opacity-40"
                    >
                      <RotateCcw className="size-3.5" />
                      {t('Giữ lại')}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </FormField>
      )}

      <FormField
        id="credentials"
        label={
          rejected.credentialFiles.length > 0
            ? t('Thêm tệp minh chứng mới (không bắt buộc)')
            : t('Minh chứng năng lực, chứng chỉ (không bắt buộc)')
        }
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
              maxFiles={Math.max(0, slotsLeft)}
            />
          )}
        />
      </FormField>

      {errors.root?.server?.message && (
        <FormAlert
          message={errors.root.server.message}
          onClose={() => clearErrors('root.server')}
        />
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={isSubmitting}
          onClick={onCancel}
          className="h-11 rounded-xl sm:flex-1"
        >
          {t('Hủy')}
        </Button>
        <SubmitButton loading={isSubmitting} className="sm:flex-2">
          {t('Gửi hồ sơ')}
          <Send />
        </SubmitButton>
      </div>
    </form>
  );
}

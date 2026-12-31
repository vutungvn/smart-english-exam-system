import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { CircleCheck, CircleX, Mail } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useApproveTeacherApplicationMutation,
  useRejectTeacherApplicationMutation,
  type AdminTeacherApplicationDetail,
} from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { FormAlert } from '@/components/form/FormAlert';
import { FormField } from '@/components/form/FormField';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/UserAvatar';
import { textareaClass } from '@/features/question-bank/form/styles';
import { applyFieldErrors } from '@/lib/form-errors';
import { cn } from '@/lib/utils';
import { REJECT_REASON } from '../labels';
import { useTranslation } from '@/i18n';

interface ReviewDialogProps {
  /** Hồ sơ đang xét; null thì hộp thoại đóng */
  application: AdminTeacherApplicationDetail | null;
  onClose: () => void;
  /** Thành công: nơi gọi đóng hộp thoại và hiện thông báo */
  onDone: (message: string) => void;
  /** Hồ sơ đã được xét ở nơi khác (tab khác, admin khác): nơi gọi tải lại hồ sơ */
  onStale: (message: string) => void;
}

const cancelButton = 'h-11 rounded-xl px-4';

function Applicant({ application }: { application: AdminTeacherApplicationDetail }) {
  const { teacher } = application;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface-low px-4 py-3">
      <UserAvatar
        fullName={teacher.fullName}
        avatarUrl={teacher.avatarUrl}
        className="size-10 text-sm"
      />
      <div className="min-w-0">
        <p className="truncate font-semibold text-foreground">{teacher.fullName}</p>
        <p className="truncate text-xs text-muted-foreground">{teacher.email}</p>
      </div>
    </div>
  );
}

export function ApproveDialog({ application, onClose, onDone, onStale }: ReviewDialogProps) {
  const { t } = useTranslation();
  const [approve, { isLoading }] = useApproveTeacherApplicationMutation();
  const [error, setError] = useState<string>();

  const close = () => {
    setError(undefined);
    onClose();
  };

  const confirm = async () => {
    if (!application) return;
    setError(undefined);
    try {
      await approve(application.id).unwrap();
      onDone(t('Đã duyệt hồ sơ của {{fullName}}', { fullName: application.teacher.fullName }));
    } catch (err) {
      const apiError = toApiError(err);
      if (apiError.code === 'TEACHER_APPLICATION_ALREADY_REVIEWED') onStale(apiError.message);
      else setError(apiError.message);
    }
  };

  const locked = application?.teacher.status === 'LOCKED';

  return (
    <AppDialog
      open={application !== null}
      onOpenChange={(open) => !open && close()}
      busy={isLoading}
      title={t('Duyệt hồ sơ giáo viên?')}
      description={t(
        'Giáo viên được dùng khu giáo viên: soạn câu hỏi, đề thi và chấm bài. Quyết định này không đổi lại được.',
      )}
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            className={cancelButton}
            disabled={isLoading}
            onClick={close}
          >
            {t('Hủy')}
          </Button>
          <Button
            type="button"
            className="h-11 rounded-xl px-4"
            disabled={isLoading}
            onClick={() => void confirm()}
          >
            <CircleCheck />
            {isLoading ? t('Đang duyệt…') : t('Duyệt hồ sơ')}
          </Button>
        </>
      }
    >
      {application && (
        <div className="space-y-4">
          {error && <FormAlert message={error} />}
          <Applicant application={application} />
          {locked && (
            <p className="rounded-2xl bg-warning-soft px-4 py-3 text-sm text-on-warning-soft">
              {t(
                'Tài khoản này đang bị khóa. Hồ sơ vẫn được duyệt nhưng giáo viên chỉ đăng nhập được sau khi bạn mở khóa.',
              )}
            </p>
          )}
          <p className="flex items-center gap-1.5 text-xs text-subtle">
            <Mail className="size-3.5" />
            {t('Giáo viên nhận email báo hồ sơ đã được duyệt.')}
          </p>
        </div>
      )}
    </AppDialog>
  );
}

// Lý do đếm sau khi bỏ khoảng trắng hai đầu, khớp backend (toàn khoảng trắng coi như trống)
const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(REJECT_REASON.min, `Lý do từ chối tối thiểu ${REJECT_REASON.min} ký tự`)
    .max(REJECT_REASON.max, `Lý do từ chối tối đa ${REJECT_REASON.max} ký tự`),
});
type RejectValues = z.infer<typeof rejectSchema>;

export function RejectDialog({ application, onClose, onDone, onStale }: ReviewDialogProps) {
  const { t } = useTranslation();
  const [reject, { isLoading }] = useRejectTeacherApplicationMutation();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    setError: setFieldError,
    control,
    formState: { errors },
  } = useForm<RejectValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: '' },
    mode: 'onChange',
  });

  const length = useWatch({ control, name: 'reason' }).trim().length;
  const valid = length >= REJECT_REASON.min && length <= REJECT_REASON.max;

  const close = () => {
    reset();
    setError(undefined);
    onClose();
  };

  const submit = handleSubmit(async ({ reason }) => {
    if (!application) return;
    setError(undefined);
    try {
      await reject({ id: application.id, rejectApplicationDto: { reason } }).unwrap();
      reset();
      onDone(t('Đã từ chối hồ sơ của {{fullName}}', { fullName: application.teacher.fullName }));
    } catch (err) {
      const apiError = toApiError(err);
      if (apiError.code === 'TEACHER_APPLICATION_ALREADY_REVIEWED') {
        reset();
        onStale(apiError.message);
      } else if (!applyFieldErrors(apiError, setFieldError, ['reason'])) {
        setError(apiError.message);
      }
    }
  });

  return (
    <AppDialog
      open={application !== null}
      onOpenChange={(open) => !open && close()}
      busy={isLoading}
      title={t('Từ chối hồ sơ giáo viên?')}
      description={t(
        'Giáo viên nhận lý do qua email và trên trang trạng thái hồ sơ. Quyết định này không đổi lại được.',
      )}
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            className={cancelButton}
            disabled={isLoading}
            onClick={close}
          >
            {t('Hủy')}
          </Button>
          <Button
            type="submit"
            form="reject-application-form"
            className="h-11 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
            disabled={isLoading || !valid}
          >
            <CircleX />
            {isLoading ? t('Đang từ chối…') : t('Từ chối hồ sơ')}
          </Button>
        </>
      }
    >
      {application && (
        <form
          id="reject-application-form"
          noValidate
          onSubmit={(event) => void submit(event)}
          className="space-y-4"
        >
          {error && <FormAlert message={error} />}
          <Applicant application={application} />
          <FormField
            id="reject-reason"
            label={t('Lý do từ chối')}
            required
            error={errors.reason?.message}
            hint={
              <span
                className={cn(
                  'text-xs tabular-nums',
                  length > 0 && !valid ? 'text-destructive' : 'text-subtle',
                )}
              >
                {length}/{REJECT_REASON.max}
              </span>
            }
          >
            <textarea
              id="reject-reason"
              {...register('reason')}
              maxLength={REJECT_REASON.max + 50}
              aria-invalid={errors.reason ? true : undefined}
              placeholder={t(
                'Ví dụ: minh chứng chưa rõ ràng, vui lòng gửi bản scan chứng chỉ TOEIC còn hạn…',
              )}
              className={cn(textareaClass, 'min-h-28')}
            />
          </FormField>
          <p className="flex items-center gap-1.5 text-xs text-subtle">
            <Mail className="size-3.5" />
            {t('Từ {{min}} đến {{max}} ký tự. Giáo viên sẽ đọc được lý do này.', {
              min: REJECT_REASON.min,
              max: REJECT_REASON.max,
            })}
          </p>
        </form>
      )}
    </AppDialog>
  );
}

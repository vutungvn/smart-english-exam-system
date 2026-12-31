import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Lock, RotateCw } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { AppDialog } from '@/components/AppDialog';
import { FormAlert } from '@/components/form/FormAlert';
import { FormField } from '@/components/form/FormField';
import { SubmitButton } from '@/components/form/SubmitButton';
import { Button } from '@/components/ui/button';
import { ToggleSwitch } from '@/features/question-bank/components/FilterControls';
import { inputClass, textareaClass } from '@/features/question-bank/form/styles';
import { applyFieldErrors } from '@/lib/form-errors';
import { cn } from '@/lib/utils';
import { EXAM_TYPE_META, SCALES, type ExamFormValues } from '../exam-meta';
import type { ScoringScale } from '@/api/generated';
import { t, translateMessage, useTranslation } from '@/i18n';

// Luật khớp CreateExamDto ở backend; ô số giữ dạng chuỗi để ô trống không thành NaN
const schema = z
  .object({
    title: z.string(),
    description: z.string(),
    scoringScale: z.enum(['TOEIC_990', 'TOEIC_SW', 'PERCENT']),
    durationMinutes: z.string(),
    maxAttempts: z.string(),
    allowPartPractice: z.boolean(),
    shuffleQuestions: z.boolean(),
  })
  .superRefine((values, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (!values.title.trim()) issue('title', t('Nhập tên đề'));
    else if (values.title.trim().length > 255) issue('title', t('Tên đề tối đa 255 ký tự'));
    if (values.description.length > 2000) issue('description', t('Mô tả tối đa 2000 ký tự'));
    const minutes = Number(values.durationMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 300) {
      issue('durationMinutes', t('Thời gian từ 1 đến 300 phút'));
    }
    if (values.maxAttempts.trim()) {
      const attempts = Number(values.maxAttempts);
      if (!Number.isInteger(attempts) || attempts < 1 || attempts > 100) {
        issue('maxAttempts', t('Số lần làm từ 1 đến 100, để trống nếu không giới hạn'));
      }
    }
  });

type FormValues = z.infer<typeof schema>;

// Lỗi VALIDATION_ERROR của server gắn được vào các ô này
const SERVER_FIELDS = [
  'title',
  'description',
  'scoringScale',
  'durationMinutes',
  'maxAttempts',
  'allowPartPractice',
  'shuffleQuestions',
] as const;

interface ExamFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Có khi sửa thông tin đề đã có */
  initial?: ExamFormValues;
  /** Đề đã có phần thi thì không đổi được loại đề (backend chặn đổi thang điểm) */
  lockScale?: boolean;
  /** Đề đang xuất bản thì không đổi được cài đặt đảo câu (học viên đang làm sẽ bị nhảy câu) */
  lockShuffle?: boolean;
  /** Gửi API; ném lỗi (từ `.unwrap()`) để hộp thoại hiện lên đúng ô */
  onSubmit: (values: ExamFormValues) => Promise<void>;
  /** Sửa đề gặp 409: tải bản mới nhất từ server và điền lại form */
  onReload?: () => Promise<ExamFormValues | undefined>;
}

function toFormValues(initial?: ExamFormValues): FormValues {
  return {
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    scoringScale: initial?.scoringScale ?? 'TOEIC_990',
    durationMinutes: String(initial?.durationMinutes ?? EXAM_TYPE_META.TOEIC_990.defaultMinutes),
    maxAttempts: initial?.maxAttempts ? String(initial.maxAttempts) : '',
    allowPartPractice: initial?.allowPartPractice ?? true,
    shuffleQuestions: initial?.shuffleQuestions ?? true,
  };
}

// Mỗi lần mở hộp thoại tạo mới form (key ở nơi gọi) để không giữ dữ liệu lần trước
export function ExamFormDialog({
  open,
  onOpenChange,
  initial,
  lockScale = false,
  lockShuffle = false,
  onSubmit,
  onReload,
}: ExamFormDialogProps) {
  const { t } = useTranslation();
  const editing = !!initial;
  const [conflict, setConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toFormValues(initial) });
  const [scale, allowPartPractice, shuffleQuestions] = useWatch({
    control,
    name: ['scoringScale', 'allowPartPractice', 'shuffleQuestions'],
  });
  const formError = errors.root?.server?.message;

  const chooseScale = (next: ScoringScale) => {
    // Bấm lại loại đang chọn: giữ nguyên thời gian giáo viên đã nhập
    if (next === scale) return;
    setValue('scoringScale', next, { shouldDirty: true });
    // Đổi loại đề luôn đặt lại thời gian gợi ý, kể cả khi đã tự sửa
    setValue('durationMinutes', String(EXAM_TYPE_META[next].defaultMinutes), { shouldDirty: true });
    clearErrors('durationMinutes');
  };

  const submit = async (values: FormValues) => {
    setConflict(false);
    try {
      await onSubmit({
        title: values.title.trim(),
        description: values.description.trim(),
        scoringScale: values.scoringScale,
        durationMinutes: Number(values.durationMinutes),
        maxAttempts: values.maxAttempts.trim() ? Number(values.maxAttempts) : null,
        allowPartPractice: values.allowPartPractice,
        shuffleQuestions: values.shuffleQuestions,
      });
    } catch (err) {
      const apiError = toApiError(err);
      if (apiError.code === 'VERSION_CONFLICT') {
        setConflict(true);
        return;
      }
      if (applyFieldErrors(apiError, setError, SERVER_FIELDS)) return;
      setError('root.server', { type: apiError.code, message: apiError.message });
    }
  };

  const reload = async () => {
    if (!onReload) return;
    setReloading(true);
    try {
      const latest = await onReload();
      if (latest) reset(toFormValues(latest));
      setConflict(false);
    } finally {
      setReloading(false);
    }
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      busy={isSubmitting}
      title={editing ? t('Sửa thông tin đề') : t('Tạo đề thi')}
      description={
        editing
          ? t('Đổi tên, thời gian và cấu hình làm bài. Nội dung đề sửa ở màn soạn đề.')
          : t('Chọn loại đề, sau đó thêm các Part và câu hỏi ở màn soạn đề.')
      }
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            className="h-11 rounded-xl px-4"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
          >
            {t('Hủy')}
          </Button>
          <SubmitButton
            form="exam-form"
            loading={isSubmitting}
            className="h-11 w-auto px-5 text-sm"
          >
            {editing ? t('Lưu thông tin') : t('Tạo và soạn đề')}
          </SubmitButton>
        </>
      }
    >
      <form id="exam-form" noValidate onSubmit={handleSubmit(submit)} className="space-y-5">
        {conflict && (
          <FormAlert
            message={t(
              'Đề vừa được cập nhật ở nơi khác (tab hoặc thiết bị khác). Tải bản mới nhất rồi sửa lại; thay đổi chưa lưu ở đây sẽ mất.',
            )}
          >
            <button
              type="button"
              disabled={reloading}
              onClick={() => void reload()}
              className="inline-flex items-center gap-1 underline-offset-4 hover:underline disabled:opacity-50"
            >
              <RotateCw className={cn('size-3.5', reloading && 'animate-spin')} />
              {t('Tải bản mới nhất')}
            </button>
          </FormAlert>
        )}

        <FormField id="exam-title" label={t('Tên đề')} required error={errors.title?.message}>
          <input
            id="exam-title"
            placeholder={t('Ví dụ: TOEIC LR – Đề số 2')}
            aria-invalid={!!errors.title}
            className={inputClass}
            {...register('title')}
          />
        </FormField>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-foreground">
            {t('Loại đề')} <span className="text-destructive">*</span>
          </p>
          <div
            role="radiogroup"
            aria-label={t('Loại đề')}
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            {SCALES.map((item) => {
              const meta = EXAM_TYPE_META[item];
              const Icon = meta.icon;
              const active = scale === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={lockScale && !active}
                  onClick={() => chooseScale(item)}
                  className={cn(
                    'flex items-start gap-3 rounded-2xl border p-3 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-col sm:gap-2',
                    active
                      ? 'border-primary bg-accent ring-1 ring-primary'
                      : 'border-border hover:border-primary/40 hover:bg-surface-low',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-xl',
                      active ? 'bg-primary text-white' : 'bg-background text-muted-foreground',
                    )}
                  >
                    <Icon className="size-4.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">
                      {t(meta.title)}
                    </span>
                    <span className="mt-0.5 block text-xs text-subtle">{t(meta.hint)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {lockScale && (
            <p className="flex items-center gap-1.5 text-xs text-subtle">
              <Lock className="size-3.5" />
              {t('Đề đã có phần thi nên không đổi được loại đề.')}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            id="exam-duration"
            label={t('Thời gian làm bài (phút)')}
            required
            error={errors.durationMinutes?.message}
          >
            <input
              id="exam-duration"
              type="number"
              inputMode="numeric"
              min={1}
              max={300}
              aria-invalid={!!errors.durationMinutes}
              className={inputClass}
              {...register('durationMinutes')}
            />
          </FormField>
          <FormField
            id="exam-attempts"
            label={t('Số lần làm tối đa')}
            error={errors.maxAttempts?.message}
          >
            <input
              id="exam-attempts"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              placeholder={t('Không giới hạn')}
              aria-invalid={!!errors.maxAttempts}
              className={inputClass}
              {...register('maxAttempts')}
            />
          </FormField>
        </div>

        <ToggleSwitch
          label={t('Cho học viên luyện riêng từng Part')}
          checked={allowPartPractice}
          onChange={(checked) => setValue('allowPartPractice', checked, { shouldDirty: true })}
        />

        <div className="space-y-1.5">
          <ToggleSwitch
            label={t('Đảo thứ tự câu cho mỗi học viên')}
            checked={shuffleQuestions}
            disabled={lockShuffle}
            onChange={(checked) => setValue('shuffleQuestions', checked, { shouldDirty: true })}
          />
          <p className="flex items-start gap-1.5 text-xs text-subtle">
            {lockShuffle && <Lock className="mt-0.5 size-3.5 shrink-0" />}
            {lockShuffle
              ? t('Đề đang xuất bản: gỡ xuất bản trước khi đổi cài đặt này.')
              : t(
                  'Mỗi lượt làm bài có thứ tự câu riêng trong từng Part (nhóm câu đi cùng nhau, thứ tự Part và phương án giữ nguyên) để hạn chế chép bài.',
                )}
          </p>
          {errors.shuffleQuestions?.message && (
            <p className="text-xs text-destructive">
              {translateMessage(errors.shuffleQuestions.message)}
            </p>
          )}
        </div>

        <FormField id="exam-description" label={t('Mô tả')} error={errors.description?.message}>
          <textarea
            id="exam-description"
            rows={3}
            placeholder={t('Ghi chú ngắn cho học viên: nội dung, mục tiêu của đề (không bắt buộc)')}
            className={textareaClass}
            {...register('description')}
          />
        </FormField>

        {formError && <FormAlert message={formError} onClose={() => clearErrors('root.server')} />}
      </form>
    </AppDialog>
  );
}

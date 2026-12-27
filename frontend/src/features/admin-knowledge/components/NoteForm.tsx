import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useCreateKnowledgeNoteMutation,
  useUpdateKnowledgeNoteMutation,
  type KnowledgeNoteDetail,
} from '@/api/generated';
import { FormAlert } from '@/components/form/FormAlert';
import { FormField } from '@/components/form/FormField';
import { NativeSelect } from '@/components/form/NativeSelect';
import { SubmitButton } from '@/components/form/SubmitButton';
import { ToggleSwitch } from '@/features/question-bank/components/FilterControls';
import { inputClass, textareaClass } from '@/features/question-bank/form/styles';
import { partsOfSkill, SKILL_META, SKILLS } from '@/features/question-bank/toeic';
import { applyFieldErrors } from '@/lib/form-errors';
import { cn } from '@/lib/utils';
import { CATEGORIES, CATEGORY_LABELS } from '../labels';
import { MAX_CONTENT, noteSchema, toNoteBody, toNoteValues, type NoteValues } from '../schemas';
import { useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

const SERVER_FIELDS = ['title', 'category', 'skill', 'part', 'content', 'isActive'] as const;

interface NoteFormProps {
  /** null: thêm mới */
  note: KnowledgeNoteDetail | null;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: (message: string) => void;
  /** Bỏ thay đổi đang gõ, lấy bản mới nhất (khi có người khác vừa sửa) */
  onReload: () => void;
}

export function NoteForm({ note, onDirtyChange, onSaved, onReload }: NoteFormProps) {
  const { t } = useTranslation();
  const [createNote] = useCreateKnowledgeNoteMutation();
  const [updateNote] = useUpdateKnowledgeNoteMutation();
  const [conflict, setConflict] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<NoteValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: toNoteValues(note),
  });
  const [skill, content, isActive] = useWatch({ control, name: ['skill', 'content', 'isActive'] });
  const length = content.trim().length;

  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange]);

  const submit = async (values: NoteValues) => {
    setConflict(false);
    const body = toNoteBody(values);
    try {
      if (note) {
        await updateNote({
          id: note.id,
          updateKnowledgeNoteDto: { ...body, updatedAt: note.updatedAt },
        }).unwrap();
        onSaved(t('Đã lưu "{{title}}"', { title: body.title }));
      } else {
        await createNote(body).unwrap();
        onSaved(t('Đã thêm "{{title}}"', { title: body.title }));
      }
    } catch (cause) {
      const apiError = toApiError(cause);
      if (apiError.code === 'VERSION_CONFLICT') setConflict(true);
      else if (!applyFieldErrors(apiError, setError, SERVER_FIELDS)) {
        setError('root.server', { message: apiError.message });
      }
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="surface-card space-y-5 p-5 sm:p-6">
      {conflict && (
        <FormAlert
          message={t(
            'Ghi chú vừa được sửa ở nơi khác nên chưa lưu. Hãy chép lại phần bạn đang gõ nếu cần, rồi tải bản mới nhất.',
          )}
        >
          <button type="button" onClick={onReload} className="text-destructive underline">
            {t('Tải bản mới nhất')}
          </button>
        </FormAlert>
      )}
      {errors.root?.server && <FormAlert message={errors.root.server.message ?? ''} />}

      <FormField id="note-title" label={t('Tiêu đề')} required error={errors.title?.message}>
        <input
          id="note-title"
          autoComplete="off"
          placeholder={t('Ví dụ: Phân biệt despite và although')}
          aria-invalid={!!errors.title}
          className={inputClass}
          {...register('title')}
        />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-3">
        <FormField id="note-category" label={t('Nhóm')} required error={errors.category?.message}>
          <NativeSelect id="note-category" {...register('category')}>
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {t(CATEGORY_LABELS[value])}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField id="note-skill" label={t('Kỹ năng')} error={errors.skill?.message}>
          <NativeSelect
            id="note-skill"
            {...register('skill', {
              // Part của kỹ năng cũ không dùng được cho kỹ năng mới
              onChange: () => setValue('part', '', { shouldDirty: true, shouldValidate: true }),
            })}
          >
            <option value="">{t('Mọi kỹ năng')}</option>
            {SKILLS.map((value) => (
              <option key={value} value={value}>
                {SKILL_META[value].label}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField id="note-part" label="Part" error={errors.part?.message}>
          <NativeSelect
            id="note-part"
            disabled={!skill}
            aria-invalid={!!errors.part}
            {...register('part')}
          >
            <option value="">{skill ? t('Mọi Part') : t('Chọn kỹ năng trước')}</option>
            {skill &&
              partsOfSkill(skill).map((rule) => (
                <option key={rule.part} value={rule.part}>
                  Part {rule.part} · {rule.name}
                </option>
              ))}
          </NativeSelect>
        </FormField>
      </div>

      <FormField
        id="note-content"
        label={t('Nội dung')}
        required
        error={errors.content?.message}
        hint={
          <span
            className={cn(
              'text-xs tabular-nums',
              length > MAX_CONTENT ? 'font-semibold text-destructive' : 'text-subtle',
            )}
          >
            {length.toLocaleString(currentLocale())}/{MAX_CONTENT.toLocaleString(currentLocale())}
          </span>
        }
      >
        <textarea
          id="note-content"
          placeholder={t('Ý chính, ví dụ, mẹo hoặc bẫy thường gặp')}
          aria-invalid={!!errors.content}
          className={cn(textareaClass, 'min-h-96')}
          {...register('content')}
        />
        <p className="px-1 text-xs text-muted-foreground">
          {t(
            'Mỗi ghi chú nên nói về một chủ đề. Cách một dòng trống giữa các ý để hệ thống chia đoạn đúng chỗ; dùng **chữ** để in đậm.',
          )}
        </p>
      </FormField>

      <ToggleSwitch
        label={
          isActive
            ? t('Đang bật: chatbot được dùng ghi chú này')
            : t('Đang tắt: chatbot không dùng')
        }
        checked={isActive}
        onChange={(checked) => setValue('isActive', checked, { shouldDirty: true })}
        className="sm:whitespace-normal"
      />

      <div className="flex justify-end">
        <SubmitButton loading={isSubmitting} className="h-11 w-full px-6 text-sm sm:w-auto">
          {!isSubmitting && <Save />}
          {note ? t('Lưu thay đổi') : t('Thêm ghi chú')}
        </SubmitButton>
      </div>
    </form>
  );
}

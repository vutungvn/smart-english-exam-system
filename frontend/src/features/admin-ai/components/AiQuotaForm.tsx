import { useMemo, type ReactNode } from 'react';
import { useForm, useWatch, type Path } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { useUpdateAiSettingsMutation, type AdminSettings } from '@/api/generated';
import { FormField } from '@/components/form/FormField';
import { formatNumber } from '@/features/admin/dashboard-meta';
import { SettingsCard } from '@/features/admin-settings/components/SettingsCard';
import { useSettingsForm } from '@/features/admin-settings/hooks/use-settings-form';
import { rangeHint } from '@/features/admin-settings/labels';
import { inputClass } from '@/features/question-bank/form/styles';
import { aiSchema, explanationCap, toAiDto, toAiForm, type AiForm } from '../schemas';
import { useTranslation } from '@/i18n';

interface AiQuotaFormProps {
  settings: AdminSettings;
  onDirtyChange: (dirty: boolean) => void;
}

const toForm = (settings: AdminSettings) => toAiForm(settings.ai.values);

/**
 * Hạn mức AI (chuyển từ trang Cấu hình sang, SPRINT-71): tổng lượt mỗi ngày, phần giữ cho chấm
 * Speaking/Writing, lượt giải thích và số câu chấm của mỗi học viên. Lưu qua PATCH /admin/settings/ai
 */
export function AiQuotaForm({ settings, onDirtyChange }: AiQuotaFormProps) {
  const { t } = useTranslation();
  const { ranges } = settings.ai;
  const [updateAi] = useUpdateAiSettingsMutation();
  const schema = useMemo(() => aiSchema(ranges), [ranges]);
  const form = useForm<AiForm>({
    resolver: zodResolver(schema),
    defaultValues: toForm(settings),
    mode: 'onChange',
  });
  const state = useSettingsForm({
    group: 'ai',
    form,
    settings,
    toForm,
    onDirtyChange,
    save: async (values, updatedAt) => {
      const response = await updateAi({ ...toAiDto(values), updatedAt }).unwrap();
      return response.data;
    },
  });
  const { errors } = form.formState;
  const [dailyBudget, swGradingReservedPercent] = useWatch({
    control: form.control,
    name: ['dailyBudget', 'swGradingReservedPercent'],
  });
  const cap = explanationCap({ dailyBudget, swGradingReservedPercent });

  // Các ô ràng buộc lẫn nhau: đổi tổng lượt hay tỉ lệ thì kiểm tra lại ô phụ thuộc
  const recheck = (...names: Path<AiForm>[]) => ({
    onChange: () => void form.trigger(names),
  });

  return (
    <SettingsCard
      title={t('Hạn mức AI')}
      description={t(
        'Giới hạn số lượt gọi AI mỗi ngày để không vượt gói miễn phí của Gemini. Lưu là có hiệu lực ngay.',
      )}
      info={settings.ai}
      state={state}
      onSubmit={form.handleSubmit(async (values) => {
        await state.submit(values);
      })}
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <QuotaField
          id="ai-daily-budget"
          label={t('Tổng lượt AI mỗi ngày')}
          range={rangeHint(ranges.dailyBudget)}
          error={errors.dailyBudget?.message}
          note={t(
            'Tính chung cho cả hệ thống. Hết lượt thì giải thích đáp án, trợ giảng tạm dừng, bài Speaking/Writing chờ chấm sang ngày mới.',
          )}
        >
          <input
            id="ai-daily-budget"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!errors.dailyBudget}
            className={inputClass}
            {...form.register(
              'dailyBudget',
              recheck(
                'explainDailyLimit',
                'swGradingDailyLimit',
                'analysisDailyLimit',
                'chatDailyLimit',
              ),
            )}
          />
        </QuotaField>

        <QuotaField
          id="ai-sw-reserved"
          label={t('Giữ riêng cho chấm Speaking/Writing (%)')}
          range={rangeHint(ranges.swGradingReservedPercent)}
          error={errors.swGradingReservedPercent?.message}
          note={
            cap === null
              ? t('Giải thích đáp án, phân tích năng lực và trợ giảng chỉ được dùng phần còn lại.')
              : t(
                  'Giải thích đáp án, phân tích năng lực và trợ giảng dùng chung tối đa {{cap}} lượt/ngày, còn lại để chấm Speaking/Writing.',
                  { cap: formatNumber(cap) },
                )
          }
        >
          <input
            id="ai-sw-reserved"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!errors.swGradingReservedPercent}
            className={inputClass}
            {...form.register(
              'swGradingReservedPercent',
              recheck('explainDailyLimit', 'analysisDailyLimit', 'chatDailyLimit'),
            )}
          />
        </QuotaField>

        <QuotaField
          id="ai-explain-limit"
          label={t('Lượt giải thích / học viên / ngày')}
          range={rangeHint(ranges.explainDailyLimit)}
          error={errors.explainDailyLimit?.message}
          note={t(
            'Lời giải thích đã có sẵn không tính lượt. Học viên đã dùng nhiều hơn mức mới thì còn 0 lượt.',
          )}
        >
          <input
            id="ai-explain-limit"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!errors.explainDailyLimit}
            className={inputClass}
            {...form.register('explainDailyLimit')}
          />
        </QuotaField>

        <QuotaField
          id="ai-sw-limit"
          label={t('Câu Speaking/Writing được chấm / học viên / ngày')}
          range={rangeHint(ranges.swGradingDailyLimit)}
          error={errors.swGradingDailyLimit?.message}
          note={t(
            'Mỗi đề đầy đủ có 19 câu, tính cả lần học viên bấm Chấm lại. Câu vượt mức chờ chấm sang ngày mới, không bị lỗi.',
          )}
        >
          <input
            id="ai-sw-limit"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!errors.swGradingDailyLimit}
            className={inputClass}
            {...form.register('swGradingDailyLimit')}
          />
        </QuotaField>

        <QuotaField
          id="ai-analysis-limit"
          label={t('Lượt phân tích năng lực / học viên / ngày')}
          range={rangeHint(ranges.analysisDailyLimit)}
          error={errors.analysisDailyLimit?.message}
          note={t(
            'Chỉ trừ khi AI viết xong. Số liệu không đổi thì dùng lại kết quả cũ, không tính lượt.',
          )}
        >
          <input
            id="ai-analysis-limit"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!errors.analysisDailyLimit}
            className={inputClass}
            {...form.register('analysisDailyLimit')}
          />
        </QuotaField>

        <QuotaField
          id="ai-chat-limit"
          label={t('Tin hỏi trợ giảng AI / học viên / ngày')}
          range={rangeHint(ranges.chatDailyLimit)}
          error={errors.chatDailyLimit?.message}
          note={t(
            'Mỗi tin gửi tính một lượt, kể cả khi học viên bấm dừng. AI lỗi chưa trả lời được chữ nào thì trả lại lượt.',
          )}
        >
          <input
            id="ai-chat-limit"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={!!errors.chatDailyLimit}
            className={inputClass}
            {...form.register('chatDailyLimit')}
          />
        </QuotaField>
      </div>

      <p className="flex items-start gap-2 rounded-2xl bg-surface-low px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        {t(
          'Hạ hạn mức thấp hơn số đã dùng hôm nay thì chặn từ lượt kế tiếp. Tăng hạn mức không làm các câu đang chờ chấm chạy sớm hơn: các câu đó vẫn chờ tới giờ làm mới.',
        )}
      </p>
    </SettingsCard>
  );
}

function QuotaField({
  id,
  label,
  range,
  error,
  note,
  children,
}: {
  id: string;
  label: string;
  range: string;
  error?: string;
  note: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <FormField
        id={id}
        label={label}
        required
        hint={<span className="text-xs whitespace-nowrap text-subtle">{range}</span>}
        error={error}
      >
        {children}
      </FormField>
      <p className="mt-1.5 px-1 text-xs text-subtle">{note}</p>
    </div>
  );
}

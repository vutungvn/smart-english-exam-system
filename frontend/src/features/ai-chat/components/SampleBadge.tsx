import { useTranslation } from '@/i18n';
/** Máy chủ chưa có khóa Gemini: câu trả lời chỉ để thử giao diện */
export function SampleBadge() {
  const { t } = useTranslation();
  return (
    <span className="inline-block rounded-full bg-warning/20 px-2 py-0.5 text-[11px] font-semibold text-on-warning-soft">
      {t('Dữ liệu mẫu')}
    </span>
  );
}

import { Languages } from 'lucide-react';
import { toast } from 'sonner';
import {
  PreferenceMenu,
  preferenceTriggerClass,
  type PreferenceOption,
} from '@/components/PreferenceMenu';
import { changeLanguage, msg, useTranslation } from '@/i18n';
import { parseLanguage } from '@/i18n/language';
import { cn } from '@/lib/utils';

// Tên ngôn ngữ giữ nguyên ở mọi giao diện để ai cũng nhận ra ngôn ngữ của mình
const LANGUAGES = [
  { value: 'vi', label: msg('Tiếng Việt'), hint: 'VI', available: true },
  { value: 'en', label: msg('English'), hint: 'EN', available: true },
] satisfies PreferenceOption[];

/** Nút chọn ngôn ngữ giao diện, đặt cạnh nút Sáng/Tối ở mọi thanh trên */
export function LanguageMenu({ className }: { className?: string }) {
  const { t, language } = useTranslation();
  const { label, hint } = LANGUAGES.find((item) => item.value === language) ?? LANGUAGES[0];

  function change(value: string) {
    changeLanguage(parseLanguage(value)).catch(() => {
      toast.error(t('Không tải được ngôn ngữ, vui lòng kiểm tra mạng và thử lại'));
    });
  }

  return (
    <PreferenceMenu
      label={t('Ngôn ngữ')}
      options={LANGUAGES}
      value={language}
      onChange={change}
      trigger={
        <button
          type="button"
          aria-label={t('Ngôn ngữ: {{label}}', { label: t(label) })}
          className={cn(preferenceTriggerClass, 'w-11 shrink-0 sm:w-auto sm:px-3', className)}
        >
          <Languages className="size-5" />
          <span className="hidden text-xs font-bold sm:inline">{hint}</span>
        </button>
      }
    />
  );
}

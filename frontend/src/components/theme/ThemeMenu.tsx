import { Monitor, Moon, Sun } from 'lucide-react';
import {
  PreferenceMenu,
  preferenceTriggerClass,
  type PreferenceOption,
} from '@/components/PreferenceMenu';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { parseTheme, saveTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { themeChanged } from '@/store/slice/theme-slice';
import { msg, useTranslation } from '@/i18n';

const THEMES = [
  { value: 'light', label: msg('Sáng'), icon: Sun, available: true },
  { value: 'dark', label: msg('Tối'), icon: Moon, available: true },
  { value: 'system', label: msg('Theo hệ thống'), icon: Monitor, available: true },
] satisfies PreferenceOption[];

/** Nút chọn giao diện Sáng / Tối / Theo hệ thống, dùng ở mọi thanh trên */
export function ThemeMenu({ className }: { className?: string }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const preference = useAppSelector((state) => state.theme.preference);
  const { label, icon: Icon } = THEMES.find((theme) => theme.value === preference) ?? THEMES[0];

  function change(value: string) {
    const next = parseTheme(value);
    saveTheme(next);
    dispatch(themeChanged(next));
  }

  return (
    <PreferenceMenu
      label={t('Giao diện')}
      options={THEMES}
      value={preference}
      onChange={change}
      trigger={
        <button
          type="button"
          aria-label={t('Giao diện: {{label}}', { label: t(label) })}
          className={cn(preferenceTriggerClass, 'w-11 shrink-0', className)}
        >
          <Icon className="size-5" />
        </button>
      }
    />
  );
}

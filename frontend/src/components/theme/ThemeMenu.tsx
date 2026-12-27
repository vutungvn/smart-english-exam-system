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

const THEMES = [
  { value: 'light', label: 'Sáng', icon: Sun, available: true },
  { value: 'dark', label: 'Tối', icon: Moon, available: true },
  { value: 'system', label: 'Theo hệ thống', icon: Monitor, available: true },
] satisfies PreferenceOption[];

/** Nút chọn giao diện Sáng / Tối / Theo hệ thống, dùng ở mọi thanh trên */
export function ThemeMenu({ className }: { className?: string }) {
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
      label="Giao diện"
      options={THEMES}
      value={preference}
      onChange={change}
      trigger={
        <button
          type="button"
          aria-label={`Giao diện: ${label}`}
          className={cn(preferenceTriggerClass, 'w-11 shrink-0', className)}
        >
          <Icon className="size-5" />
        </button>
      }
    />
  );
}

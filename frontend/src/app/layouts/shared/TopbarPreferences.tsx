import { Languages } from 'lucide-react';
import {
  PreferenceMenu,
  preferenceTriggerClass,
  type PreferenceOption,
} from '@/components/PreferenceMenu';
import { cn } from '@/lib/utils';

// TẠM: chưa làm đa ngôn ngữ, chỉ dựng sẵn chỗ trên thanh trên.
// Lựa chọn cố định là Tiếng Việt, English khóa kèm nhãn "Sắp có".

const LANGUAGES: PreferenceOption[] = [
  { value: 'vi', label: 'Tiếng Việt', hint: 'VI', available: true },
  { value: 'en', label: 'English', hint: 'EN', available: false },
];

export function LanguageMenu() {
  return (
    <PreferenceMenu
      label="Ngôn ngữ"
      options={LANGUAGES}
      value="vi"
      trigger={
        <button
          type="button"
          aria-label="Ngôn ngữ: Tiếng Việt"
          className={cn(preferenceTriggerClass, 'w-11 sm:w-auto sm:px-3')}
        >
          <Languages className="size-5" />
          <span className="hidden text-xs font-bold sm:inline">VI</span>
        </button>
      }
    />
  );
}

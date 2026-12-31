import type { ReactNode } from 'react';
import { DropdownMenu } from 'radix-ui';
import { Check, type LucideIcon } from 'lucide-react';
import { useTranslation, type Msg } from '@/i18n';

export interface PreferenceOption {
  value: string;
  label: Msg;
  icon?: LucideIcon;
  hint?: string;
  available: boolean;
}

export const preferenceTriggerClass =
  'flex h-11 items-center justify-center gap-1.5 rounded-xl text-foreground lg:bg-card lg:shadow-card outline-none hover:bg-accent hover:text-brand focus-visible:ring-3 focus-visible:ring-primary/30 data-[state=open]:bg-accent data-[state=open]:text-brand';

interface PreferenceMenuProps {
  label: string;
  options: PreferenceOption[];
  value: string;
  onChange?: (value: string) => void;
  trigger: ReactNode;
}

/** Menu chọn một giá trị; lựa chọn chưa làm (`available: false`) bị khóa kèm nhãn "Sắp có" */
export function PreferenceMenu({ label, options, value, onChange, trigger }: PreferenceMenuProps) {
  const { t } = useTranslation();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 w-56 rounded-2xl border border-border bg-card p-1.5 shadow-xl shadow-navy/10 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <DropdownMenu.Label className="px-3 pt-1.5 pb-1 text-[11px] font-bold tracking-wider text-subtle uppercase">
            {label}
          </DropdownMenu.Label>

          <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
            {options.map(
              ({ value: optionValue, label: optionLabel, icon: Icon, hint, available }) => (
                <DropdownMenu.RadioItem
                  key={optionValue}
                  value={optionValue}
                  disabled={!available}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground outline-none select-none data-disabled:cursor-default data-disabled:text-subtle data-highlighted:bg-accent data-highlighted:text-brand"
                >
                  {Icon ? (
                    <Icon className="size-4" />
                  ) : (
                    <span className="w-5 text-[11px] font-bold text-subtle">{hint}</span>
                  )}
                  <span className="flex-1">{t(optionLabel)}</span>
                  {available ? (
                    <DropdownMenu.ItemIndicator>
                      <Check className="size-4 text-primary" />
                    </DropdownMenu.ItemIndicator>
                  ) : (
                    <span className="rounded-md bg-background px-1.5 py-0.5 text-[10px] font-semibold text-subtle">
                      {t('Sắp có')}
                    </span>
                  )}
                </DropdownMenu.RadioItem>
              ),
            )}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

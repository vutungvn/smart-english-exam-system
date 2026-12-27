import { Fragment } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { msg, useTranslation } from '@/i18n';

const STEPS = [
  { title: msg('Tải tệp lên'), hint: msg('Chọn tệp .zip câu hỏi') },
  { title: msg('Xem trước & kiểm tra'), hint: msg('Rà soát lỗi theo dòng, cột') },
  { title: msg('Hoàn tất'), hint: msg('Lưu vào ngân hàng') },
] as const;

/** current: 0, 1, 2. Bước trước current hiện dấu tích xanh */
export function ImportStepper({ current }: { current: number }) {
  const { t } = useTranslation();
  return (
    <ol
      aria-label={t('Các bước nhập câu hỏi')}
      className="flex items-center gap-2 surface-card px-4 py-4 sm:gap-4 sm:px-6"
    >
      {STEPS.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <Fragment key={String(step.title)}>
            {index > 0 && (
              <li
                aria-hidden
                className={cn(
                  'h-0.5 min-w-4 flex-1 rounded-full',
                  done || active ? 'bg-success/60' : 'bg-border',
                )}
              />
            )}
            <li
              aria-current={active ? 'step' : undefined}
              className="flex shrink-0 items-center gap-3"
            >
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full text-sm font-bold',
                  done && 'bg-success text-white',
                  active && 'bg-primary text-white shadow-md shadow-primary/30',
                  !done && !active && 'border-2 border-border text-subtle',
                )}
              >
                {done ? <Check className="size-4" /> : index + 1}
              </span>
              {/* Màn hẹp chỉ hiện tên bước đang làm cho đỡ chật */}
              <span className={cn('min-w-0', !active && 'hidden md:block')}>
                <span
                  className={cn(
                    'block text-sm font-semibold',
                    active ? 'text-foreground' : done ? 'text-success' : 'text-subtle',
                  )}
                >
                  {t(step.title)}
                </span>
                <span className={cn('block text-xs', active ? 'text-primary' : 'text-subtle')}>
                  {t(step.hint)}
                </span>
              </span>
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}

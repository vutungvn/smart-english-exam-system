import { CircleCheck, CircleX, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { Toaster } from 'sonner';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n';

function ToastIcon({ icon: Icon, className }: { icon: LucideIcon; className: string }) {
  return (
    <span
      aria-hidden
      className={cn('flex size-9 items-center justify-center rounded-xl', className)}
    >
      <Icon className="size-4.5" />
    </span>
  );
}

/**
 * Toast dùng chung: thẻ trắng nằm dưới thanh trên (không che chuông), icon màu theo loại.
 * Tắt style gốc của sonner (`unstyled`), chỉ giữ phần vị trí, xếp chồng và chuyển động
 */
export function AppToaster() {
  const { t } = useTranslation();
  return (
    <Toaster
      position="top-right"
      closeButton
      gap={12}
      offset={{ top: 88, right: 32 }}
      mobileOffset={{ top: 76, left: 16, right: 16 }}
      containerAriaLabel={t('Thông báo')}
      className="font-sans!"
      style={{ '--width': '24rem' } as React.CSSProperties}
      icons={{
        success: <ToastIcon icon={CircleCheck} className="bg-success-soft text-success" />,
        info: <ToastIcon icon={Info} className="bg-accent text-primary" />,
        warning: (
          <ToastIcon icon={TriangleAlert} className="bg-warning-soft text-on-warning-soft" />
        ),
        error: <ToastIcon icon={CircleX} className="bg-danger-soft text-destructive" />,
        close: <X className="size-4" />,
      }}
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: t('Đóng thông báo'),
        classNames: {
          // Toast nằm sau trong chồng: ẩn nội dung, chỉ thấy mép thẻ
          toast:
            'grid w-(--width) grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 rounded-2xl border border-border bg-card p-4 pr-12 shadow-xl shadow-navy/10 data-[expanded=false]:data-[front=false]:*:opacity-0',
          content: 'col-start-2 self-center',
          title: 'text-sm leading-5 font-semibold text-foreground',
          description: 'mt-0.5 text-sm leading-5 text-muted-foreground',
          actionButton:
            'col-start-2 mt-3 h-9 justify-self-start rounded-lg bg-primary px-4 text-sm font-semibold text-white outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-primary/30',
          closeButton:
            'absolute top-3 right-3 flex size-8 items-center justify-center rounded-lg text-subtle outline-none hover:bg-accent hover:text-brand focus-visible:ring-3 focus-visible:ring-primary/30',
        },
      }}
    />
  );
}

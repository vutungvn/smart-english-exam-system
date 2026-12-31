import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface OverviewCardProps {
  id: string;
  title: string;
  hint: string;
  className?: string;
  children: ReactNode;
}

/** Khung thẻ của trang Tổng quan: tiêu đề, dòng giải thích, nội dung */
export function OverviewCard({ id, title, hint, className, children }: OverviewCardProps) {
  return (
    <section
      aria-labelledby={id}
      className={cn('flex min-w-0 flex-col surface-card p-5 sm:p-6', className)}
    >
      <h2 id={id} className="text-lg font-bold text-foreground">
        {title}
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
      {children}
    </section>
  );
}

export function OverviewEmpty({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="mt-5 flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
      <Icon className="size-7 text-subtle" />
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

import type { ReactNode } from 'react';

interface FormSectionProps {
  step: number;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}

// Khối đánh số của form soạn câu hỏi: đi từ trên xuống theo thứ tự cần nhập
export function FormSection({ step, title, description, action, children }: FormSectionProps) {
  return (
    <section className="surface-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4 border-b border-border pb-3.5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-brand-deep">
            {step}
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-foreground">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

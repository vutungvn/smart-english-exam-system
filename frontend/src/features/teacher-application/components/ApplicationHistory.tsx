import { ChevronDown } from 'lucide-react';
import type { MyTeacherApplication } from '@/api/generated';
import { formatDateTime } from '@/features/profile/format';
import { cn } from '@/lib/utils';
import { APPLICATION_STATUS_META } from '../labels';
import { ApplicationDetails } from './ApplicationDetails';
import { t, useTranslation } from '@/i18n';

/** Các lần gửi trước lần hiện tại (mới nhất trước); bấm từng lần để xem lại nội dung đã gửi */
export function ApplicationHistory({
  applications,
  title = t('Các lần gửi trước'),
}: {
  applications: MyTeacherApplication[];
  title?: string;
}) {
  const { t } = useTranslation();
  if (applications.length === 0) return null;

  return (
    <section className="flex flex-col gap-2" aria-labelledby="application-history">
      <h2 id="application-history" className="text-sm font-semibold text-foreground">
        {title}
      </h2>
      <ul className="flex flex-col gap-2">
        {applications.map((application) => {
          const meta = APPLICATION_STATUS_META[application.status];
          return (
            <li key={application.id}>
              <details className="group rounded-xl border border-border bg-card">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm transition hover:bg-surface-low focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                      meta.pill,
                    )}
                  >
                    {t(meta.label)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">
                    {t('Gửi lúc {{submittedAt}}', {
                      submittedAt: formatDateTime(application.submittedAt),
                    })}
                  </span>
                  <ChevronDown
                    aria-hidden
                    className="size-4 shrink-0 text-subtle transition group-open:rotate-180"
                  />
                </summary>
                <div className="flex flex-col gap-3 px-3.5 pb-3.5">
                  {application.rejectReason && (
                    <p className="text-sm text-muted-foreground">
                      <span className="font-semibold text-foreground">{t('Lý do từ chối:')} </span>
                      {application.rejectReason}
                    </p>
                  )}
                  <ApplicationDetails application={application} />
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import type { AiErrorCount, AiModelUsage } from '@/api/generated';
import { formatNumber, formatPercent } from '@/features/admin/dashboard-meta';
import { cn } from '@/lib/utils';
import { AI_ERROR_LABELS, AI_MODEL_ROLE_LABELS } from '../ai-meta';
import { useTranslation } from '@/i18n';

const cardClass = 'surface-card p-5 sm:p-6';

/** Phân bổ lượt gọi theo model: dùng model dự phòng nhiều là dấu hiệu model chính hay hết lượt */
export function AiModelsCard({ models, calls }: { models: AiModelUsage[]; calls: number }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="ai-models-title" className={cardClass}>
      <h2 id="ai-models-title" className="text-lg font-bold text-foreground">
        {t('Theo model')}
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {t('Model chính hết lượt thì hệ thống tự chuyển sang model dự phòng')}
      </p>
      {models.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-surface-low px-4 py-6 text-center text-sm text-muted-foreground">
          {t('Chưa có lượt gọi nào trong kỳ.')}
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {models.map((item) => {
            const role = AI_MODEL_ROLE_LABELS[item.role];
            return (
              <li key={item.model}>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="min-w-0 truncate font-semibold text-foreground">
                    {item.model}
                  </span>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', role.tone)}>
                    {t(role.label)}
                  </span>
                  <span className="ml-auto text-muted-foreground tabular-nums">
                    {t('{{calls}} lượt · {{value}} thành công', {
                      calls: formatNumber(item.calls),
                      value: formatPercent(
                        item.calls ? Math.round((item.success / item.calls) * 1000) / 10 : null,
                      ),
                    })}
                  </span>
                </div>
                <ShareBar value={item.calls} total={calls} className="bg-primary" />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Lượt gọi không thành công theo loại lỗi */
export function AiErrorsCard({ errors }: { errors: AiErrorCount[] }) {
  const { t } = useTranslation();
  const total = errors.reduce((sum, item) => sum + item.count, 0);
  return (
    <section aria-labelledby="ai-errors-title" className={cardClass}>
      <h2 id="ai-errors-title" className="text-lg font-bold text-foreground">
        {t('Lỗi theo loại')}
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {total === 0
          ? t('Không có lượt gọi lỗi trong kỳ')
          : t('{{total}} lượt không thành công, đã tự thử lại hoặc chuyển model', {
              total: formatNumber(total),
            })}
      </p>
      <ul className="mt-5 space-y-4">
        {errors.map((item) => {
          const meta = AI_ERROR_LABELS[item.type];
          return (
            <li key={item.type} title={t(meta.hint)}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 text-foreground">{t(meta.label)}</span>
                <span className="shrink-0 font-semibold text-foreground tabular-nums">
                  {formatNumber(item.count)}
                </span>
              </div>
              <ShareBar value={item.count} total={total} className="bg-destructive/70" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ShareBar({
  value,
  total,
  className,
}: {
  value: number;
  total: number;
  className: string;
}) {
  return (
    <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-background">
      <div
        className={cn('h-full rounded-full', className)}
        style={{ width: `${total > 0 ? (value / total) * 100 : 0}%` }}
      />
    </div>
  );
}

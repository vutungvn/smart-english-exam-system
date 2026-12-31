import { Link } from 'react-router';
import { ChevronDown } from 'lucide-react';
import type { AbilityStats } from '@/api/generated';
import { SKILL_META } from '@/features/dashboard/skill-meta';
import { PROGRESS_PATH, formatPercent } from '@/features/progress/progress-meta';
import { cn } from '@/lib/utils';
import { ASSESSMENT_LABEL } from '../analysis-meta';
import { useTranslation } from '@/i18n';

/**
 * Chi tiết Speaking/Writing (trang Tiến độ chưa có): theo dạng câu và theo tiêu chí. Số liệu trắc
 * nghiệm theo Part, chủ đề xem ở trang Tiến độ
 */
export function OpenDetailsCard({ stats }: { stats: AbilityStats }) {
  const { t } = useTranslation();
  const parts = stats.openParts.filter((part) => part.total > 0);
  const criteria = stats.criteria.filter((criterion) => criterion.samples > 0);

  return (
    <details className="group surface-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 sm:p-6">
        <span>
          <span className="block text-lg font-bold text-foreground">{t('Số liệu chi tiết')}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {t('Speaking/Writing theo dạng câu và theo tiêu chí trong {{windowDays}} ngày', {
              windowDays: stats.thresholds.windowDays,
            })}
          </span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-subtle transition-transform group-open:rotate-180" />
      </summary>

      <div className="space-y-6 px-5 pb-5 sm:px-6 sm:pb-6">
        {parts.length === 0 && criteria.length === 0 ? (
          <p className="rounded-2xl bg-surface-low px-4 py-6 text-center text-sm text-muted-foreground">
            {t('Chưa có câu Speaking/Writing nào được chấm trong khoảng này.')}
          </p>
        ) : (
          <>
            {parts.length > 0 && (
              <div>
                <h3 className="font-semibold text-foreground">{t('Theo dạng câu')}</h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead className="text-left text-xs text-subtle">
                      <tr>
                        <th className="py-2 pr-3 font-medium">{t('Dạng câu')}</th>
                        <th className="py-2 pr-3 font-medium">{t('% điểm')}</th>
                        <th className="py-2 pr-3 font-medium">{t('Đã chấm')}</th>
                        <th className="py-2 pr-3 font-medium">{t('Bỏ trống')}</th>
                        <th className="py-2 font-medium">{t('Đánh giá')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {parts.map((part) => (
                        <tr key={`${part.skill}-${part.part}`}>
                          <td className="py-2 pr-3">
                            <span className="font-medium text-foreground">
                              {SKILL_META[part.skill].label} Part {part.part}
                            </span>
                            <span className="block text-xs text-subtle">{part.name}</span>
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{formatPercent(part.percent)}</td>
                          <td className="py-2 pr-3 tabular-nums">
                            {part.scored}
                            {part.pending > 0 && (
                              <span className="text-xs text-subtle">
                                {' '}
                                {t('(+{{pending}} chờ chấm)', { pending: part.pending })}
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{part.blank}</td>
                          <td className="py-2">
                            <AssessmentPill assessment={part.assessment} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {criteria.length > 0 && (
              <div>
                <h3 className="font-semibold text-foreground">{t('Theo tiêu chí')}</h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[420px] text-sm">
                    <thead className="text-left text-xs text-subtle">
                      <tr>
                        <th className="py-2 pr-3 font-medium">{t('Tiêu chí')}</th>
                        <th className="py-2 pr-3 font-medium">
                          {t('Trung bình', { context: 'average' })}
                        </th>
                        <th className="py-2 pr-3 font-medium">{t('Số câu')}</th>
                        <th className="py-2 font-medium">{t('Đánh giá')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {criteria.map((criterion) => (
                        <tr key={`${criterion.skill}-${criterion.key}`}>
                          <td className="py-2 pr-3">
                            <span className="font-medium text-foreground">
                              {t(criterion.label)}
                            </span>
                            <span className="block text-xs text-subtle">
                              {SKILL_META[criterion.skill].label}
                            </span>
                          </td>
                          <td className="py-2 pr-3 tabular-nums">
                            {criterion.average === null
                              ? '—'
                              : `${Number(criterion.average.toFixed(1))}/5`}
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{criterion.samples}</td>
                          <td className="py-2">
                            <AssessmentPill assessment={criterion.assessment} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        <Link
          to={PROGRESS_PATH}
          className="inline-block text-sm font-semibold text-primary hover:text-brand"
        >
          {t('Xem tiến độ chi tiết theo Part và chủ đề →')}
        </Link>
      </div>
    </details>
  );
}

function AssessmentPill({ assessment }: { assessment: keyof typeof ASSESSMENT_LABEL }) {
  const { t } = useTranslation();
  const meta = ASSESSMENT_LABEL[assessment];
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', meta.tone)}>
      {t(meta.label)}
    </span>
  );
}

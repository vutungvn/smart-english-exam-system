import { ChartNoAxesColumn } from 'lucide-react';
import type { TeacherSkillResult } from '@/api/generated';
import { formatNumber, formatPercent } from '@/features/admin/dashboard-meta';
import { SKILL_META } from '@/features/dashboard/skill-meta';
import { cn } from '@/lib/utils';
import { OverviewCard, OverviewEmpty } from './OverviewCard';
import { t, useTranslation } from '@/i18n';

/** Dòng phụ: số lượt câu đã tính và số câu còn chờ chấm */
function skillNote({ scored, pending }: TeacherSkillResult): string {
  if (scored === 0 && pending === 0) return t('Chưa có dữ liệu');
  const parts = [t('{{scored}} lượt câu', { scored: formatNumber(scored) })];
  if (pending > 0)
    parts.push(t('{{pending}} câu chờ chấm, chưa tính', { pending: formatNumber(pending) }));
  return parts.join(' · ');
}

/** Kết quả trung bình của học viên theo kỹ năng, đều quy về % để so được với nhau */
export function SkillResultsCard({ skills }: { skills: TeacherSkillResult[] }) {
  const { t } = useTranslation();
  const hasData = skills.some((item) => item.scored > 0 || item.pending > 0);
  return (
    <OverviewCard
      id="skill-results"
      title={t('Kết quả theo kỹ năng')}
      hint={t('Nghe, Đọc: % câu đúng · Nói, Viết: % điểm đạt được')}
    >
      {!hasData ? (
        <OverviewEmpty icon={ChartNoAxesColumn}>
          {t('Chưa có bài nào được nộp trong kỳ này.')}
        </OverviewEmpty>
      ) : (
        <ul className="mt-5 space-y-5">
          {skills.map((item) => {
            const { label, icon: Icon, bar, soft, iconColor } = SKILL_META[item.skill];
            return (
              <li key={item.skill} className="flex items-center gap-3">
                <span
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-xl',
                    soft,
                    iconColor,
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold text-foreground">{label}</span>
                    <span className="font-bold text-foreground tabular-nums">
                      {formatPercent(item.percent)}
                    </span>
                  </div>
                  <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-border/60">
                    <div
                      className={cn('h-full rounded-full', bar)}
                      style={{ width: `${item.percent ?? 0}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">{skillNote(item)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </OverviewCard>
  );
}

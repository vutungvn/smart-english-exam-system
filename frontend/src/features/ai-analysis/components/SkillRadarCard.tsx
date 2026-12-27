import { TrendingDown, TrendingUp } from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';
import type { AbilitySkill } from '@/api/generated';
import { SKILL_META } from '@/features/dashboard/skill-meta';
import { cn } from '@/lib/utils';
import { radarPoints, rateText, trendText } from '../analysis-meta';
import { useTranslation } from '@/i18n';

/**
 * Radar 4 kỹ năng: Listening, Reading là % câu đúng; Speaking, Writing là % điểm. Kỹ năng chưa làm
 * không vẽ (bỏ qua trục, không coi là 0%). Danh sách chữ bên dưới cho màn hình nhỏ, trình đọc màn hình
 */
export function SkillRadarCard({
  skills,
  className,
}: {
  skills: AbilitySkill[];
  className?: string;
}) {
  const { t } = useTranslation();
  const points = radarPoints(skills);
  const drawn = points.filter((point) => point.value !== null).length;

  return (
    <section
      aria-labelledby="skill-radar-title"
      className={cn('surface-card p-5 sm:p-6', className)}
    >
      <h2 id="skill-radar-title" className="text-lg font-bold text-foreground">
        {t('Năng lực 4 kỹ năng')}
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {t('Listening, Reading: % câu đúng · Speaking, Writing: % điểm')}
      </p>

      <div aria-hidden className="mt-2 h-60 sm:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={points} outerRadius="72%">
            <PolarGrid stroke="var(--border)" />
            <PolarAngleAxis dataKey="label" tick={{ fill: 'var(--subtle)', fontSize: 12 }} />
            <PolarRadiusAxis domain={[0, 100]} tickCount={5} tick={false} axisLine={false} />
            <Radar
              dataKey="value"
              stroke="var(--chart-primary)"
              fill="var(--chart-primary)"
              fillOpacity={drawn > 2 ? 0.18 : 0}
              connectNulls
              dot={{ r: 3, fill: 'var(--chart-primary)' }}
              isAnimationActive={false}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {skills.map((skill) => {
          const point = points.find((item) => item.skill === skill.skill);
          const trend = trendText(skill.trend);
          const meta = SKILL_META[skill.skill];
          return (
            <li key={skill.skill} className="rounded-2xl border border-border px-3 py-2">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <span aria-hidden className={cn('size-2.5 rounded-full', meta.bar)} />
                {meta.label}
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                {skill.dataStatus === 'NONE' ? t('Chưa làm') : rateText(skill.skill, skill.rate)}
                {point?.lowData && (
                  <span className="ml-1.5 rounded-full bg-background px-1.5 py-0.5 text-xs text-subtle">
                    {t('Ít dữ liệu')}
                  </span>
                )}
              </p>
              {trend && (
                <p
                  className={cn(
                    'mt-0.5 flex items-center gap-1 text-xs font-medium',
                    skill.trend.direction === 'IMPROVING' ? 'text-success' : 'text-destructive',
                  )}
                >
                  {skill.trend.direction === 'IMPROVING' ? (
                    <TrendingUp className="size-3.5" />
                  ) : (
                    <TrendingDown className="size-3.5" />
                  )}
                  {trend}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import { ChevronDown, ChevronUp, Minus } from 'lucide-react';
import type { ProgressSkills, ScoreTrend, Skill } from '@/api/generated';
import { formatPercent } from '@/features/progress/progress-meta';
import { cn } from '@/lib/utils';
import { skillScaled, swSummary, toeicSummary } from '../dashboard-progress';
import { SKILL_META } from '../skill-meta';
import { t, useTranslation } from '@/i18n';

const SKILLS: readonly Skill[] = ['LISTENING', 'READING', 'SPEAKING', 'WRITING'];

interface SkillCard {
  value: string;
  max?: string;
  /** % để vẽ thanh tiến độ */
  percent: number;
  note: string;
  delta: number | null;
}

/**
 * Listening, Reading: điểm quy đổi bài TOEIC LR gần nhất (5–495), chưa có thì tỉ lệ câu đúng.
 * Speaking, Writing: điểm quy đổi bài TOEIC SW gần nhất (0–200), chưa có thì % điểm trung bình các
 * câu đã chấm.
 */
function cardOf(skill: Skill, trend: ScoreTrend, skills: ProgressSkills): SkillCard {
  if (skill === 'SPEAKING' || skill === 'WRITING') return openCardOf(skill, trend, skills);
  const { latest, previous } = toeicSummary(trend.points);
  const scaled = skillScaled(latest, skill);
  if (scaled !== null) {
    const before = skillScaled(previous, skill);
    return {
      value: `${scaled}`,
      max: '495',
      percent: Math.round((scaled / 495) * 100),
      note: t('Điểm quy đổi bài TOEIC LR gần nhất'),
      delta: before === null ? null : scaled - before,
    };
  }
  const stat = skills.skills.find((item) => item.skill === skill);
  return {
    value: formatPercent(stat?.accuracy),
    percent: stat?.accuracy ?? 0,
    note: stat
      ? t('Tỉ lệ đúng · {{correct}}/{{total}} câu', { correct: stat.correct, total: stat.total })
      : t('Chưa làm câu nào'),
    delta: null,
  };
}

function openCardOf(skill: Skill, trend: ScoreTrend, skills: ProgressSkills): SkillCard {
  const { latest, previous } = swSummary(trend.points, skill);
  const scaled = skillScaled(latest, skill);
  if (scaled !== null) {
    const before = skillScaled(previous, skill);
    return {
      value: `${scaled}`,
      max: '200',
      percent: Math.round((scaled / 200) * 100),
      note: t('Điểm quy đổi bài TOEIC SW gần nhất'),
      delta: before === null ? null : scaled - before,
    };
  }
  const stat = skills.openSkills.find((item) => item.skill === skill);
  if (stat && stat.scored > 0) {
    const waiting = stat.pending
      ? ` ${t('· {{pending}} câu chờ chấm', { pending: stat.pending })}`
      : '';
    return {
      value: formatPercent(stat.percent),
      percent: stat.percent ?? 0,
      note: t('Điểm trung bình · {{scored}} câu đã chấm{{waiting}}', {
        scored: stat.scored,
        waiting,
      }),
      delta: null,
    };
  }
  return {
    value: '—',
    percent: 0,
    note: stat?.pending
      ? t('{{pending}} câu đang chờ AI chấm', { pending: stat.pending })
      : t('Chưa làm câu nào'),
    delta: null,
  };
}

export function SkillScoreCards({
  trend,
  skills,
}: {
  trend?: ScoreTrend;
  skills?: ProgressSkills;
}) {
  const { t } = useTranslation();
  if (!trend || !skills) {
    return (
      <ul aria-busy className="grid grid-cols-2 gap-4 xl:grid-cols-4 xl:gap-6">
        {SKILLS.map((skill) => (
          <li key={skill} className="h-38 animate-pulse surface-card" />
        ))}
      </ul>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4 xl:gap-6">
      {SKILLS.map((skill) => {
        const meta = SKILL_META[skill];
        const Icon = meta.icon;
        const card = cardOf(skill, trend, skills);

        return (
          <li
            key={skill}
            title={card.note}
            className={cn('flex flex-col rounded-3xl p-4 shadow-card sm:p-5', meta.soft, meta.ink)}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-card sm:size-10">
                <Icon className={cn('size-5', meta.iconColor)} />
              </span>
              {/* Màn hẹp: tên kỹ năng xuống dòng riêng dưới icon */}
              <h3 className="font-semibold max-sm:order-last max-sm:w-full">{meta.label}</h3>
              {card.delta !== null && <DeltaBadge delta={card.delta} />}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:mt-4">
              <p className="whitespace-nowrap">
                <span className="text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
                  {card.value}
                </span>
                {card.max && <span className="text-sm tabular-nums"> / {card.max}</span>}
              </p>
              {meta.aiScored && (
                <span
                  title={t('Điểm do AI chấm theo tiêu chí, không phải điểm thi chính thức')}
                  className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold whitespace-nowrap"
                >
                  {t('AI ước lượng')}
                </span>
              )}
            </div>
            {/* Có điểm quy đổi thì con số đã đủ rõ, chỉ giữ ghi chú cho trình đọc màn hình */}
            <p className={card.max ? 'sr-only' : 'mt-1 text-xs'}>{card.note}</p>
            <div className="mt-auto pt-3 sm:pt-4">
              <div className="h-2 overflow-hidden rounded-full bg-card">
                <div
                  className={cn('h-full rounded-full', meta.bar)}
                  style={{ width: `${card.percent}%` }}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function DeltaBadge({ delta }: { delta: number }) {
  const { t } = useTranslation();
  const Icon = delta > 0 ? ChevronUp : delta < 0 ? ChevronDown : Minus;
  return (
    <span
      title={t('So với lần trước')}
      className={cn(
        'ml-auto inline-flex items-center gap-0.5 rounded-full bg-card px-2 py-0.5 text-xs font-semibold tabular-nums',
        delta < 0 && 'text-destructive',
      )}
    >
      <Icon className="size-3.5" />
      {delta > 0 ? `+${delta}` : delta}
    </span>
  );
}

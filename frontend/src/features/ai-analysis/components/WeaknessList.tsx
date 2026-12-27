import { Link } from 'react-router';
import { ArrowRight, CircleCheckBig, Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { AbilityItemView, AnalysisWeaknessNoteView } from '@/api/generated';
import { SkillPill } from '@/features/question-bank/components/Pills';
import { practiceNowPath } from '@/features/ai-practice/practice-set-meta';
import { PERMISSION, useHasPermission } from '@/features/auth/permissions';
import { formatPercent } from '@/features/progress/progress-meta';
import { cn } from '@/lib/utils';
import { isChoiceSkill, itemScope, trendText } from '../analysis-meta';
import { useTranslation } from '@/i18n';

interface WeaknessListProps {
  /** Điểm yếu do hệ thống tính, đúng thứ tự ưu tiên */
  items: AbilityItemView[];
  /** Lời giải thích cùng thứ tự với items; undefined khi chưa có nhận xét */
  notes: AnalysisWeaknessNoteView[] | undefined;
}

/** Điểm yếu ưu tiên: con số lấy từ số liệu, lời giải thích và việc nên làm lấy từ nhận xét */
export function WeaknessList({ items, notes }: WeaknessListProps) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="weakness-title" className="surface-card p-5 sm:p-6">
      <h2 id="weakness-title" className="flex items-center gap-3 text-lg font-bold text-foreground">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-on-warning-soft">
          <Target className="size-5" />
        </span>
        {t('Điểm yếu cần ưu tiên')}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {t('Do hệ thống tính từ số liệu, mục hụt ngưỡng nhiều nhất đứng đầu.')}
      </p>

      {items.length === 0 ? (
        <div className="mt-5 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-8 text-center">
          <CircleCheckBig className="size-7 text-success" />
          <p className="font-semibold text-foreground">{t('Chưa có mục nào dưới ngưỡng yếu')}</p>
          <p className="text-sm text-muted-foreground">
            {t('Tiếp tục luyện đều để giữ phong độ, hoặc làm thêm bài để có đủ số liệu.')}
          </p>
        </div>
      ) : (
        <ol className="mt-5 space-y-4">
          {items.map((item, index) => (
            <WeaknessItem
              key={`${item.kind}-${item.skill}-${item.topicId ?? item.criterion ?? item.part}`}
              rank={index + 1}
              item={item}
              note={notes?.[index]}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function WeaknessItem({
  rank,
  item,
  note,
}: {
  rank: number;
  item: AbilityItemView;
  note: AnalysisWeaknessNoteView | undefined;
}) {
  const { t } = useTranslation();
  const trend = trendText(item.trend);
  const choice = isChoiceSkill(item.skill);
  const canCreateSet = useHasPermission(PERMISSION.AI_PRACTICE_CREATE);

  return (
    <li className="rounded-2xl bg-surface-low p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
          {rank}
        </span>
        <SkillPill skill={item.skill} />
        <span className="text-xs text-subtle">{itemScope(item)}</span>
        {item.severity === 'SEVERE' && (
          <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-destructive">
            {t('Yếu nặng')}
          </span>
        )}
      </div>
      <h3 className="mt-2 font-semibold text-foreground">{item.name}</h3>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">
        {choice ? t('Đúng') : t('Đạt')}{' '}
        <span className="font-bold text-destructive">{formatPercent(item.rate)}</span>
        {t('{{value}} · ngưỡng yếu {{threshold}}% · {{samples}} {{value2}}', {
          value: choice ? '' : ` ${t('điểm')}`,
          threshold: item.threshold,
          samples: item.samples,
          value2: choice ? t('lượt câu') : t('câu'),
        })}
      </p>
      {trend && (
        <p
          className={cn(
            'mt-1 flex items-center gap-1 text-xs font-medium',
            item.trend.direction === 'IMPROVING' ? 'text-success' : 'text-destructive',
          )}
        >
          {item.trend.direction === 'IMPROVING' ? (
            <TrendingUp className="size-3.5" />
          ) : (
            <TrendingDown className="size-3.5" />
          )}
          {trend}
        </p>
      )}

      {note && (
        <div className="mt-3 space-y-2 text-sm leading-relaxed">
          <p className="wrap-break-word text-foreground">{note.explanation}</p>
          <div>
            <p className="font-semibold text-foreground">{t('Nên làm')}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
              {note.actions.map((action) => (
                <li key={action} className="wrap-break-word">
                  {action}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <Link
        to={practiceNowPath(item, canCreateSet)}
        className="mt-3 flex items-center justify-end gap-1 text-sm font-semibold text-primary hover:text-brand"
      >
        {t('Luyện ngay')}
        <ArrowRight className="size-4" />
      </Link>
    </li>
  );
}

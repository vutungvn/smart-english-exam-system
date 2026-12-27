import { ChevronRight, CircleHelp } from 'lucide-react';
import { Link } from 'react-router';
import type { TeacherWrongQuestion } from '@/api/generated';
import { formatNumber, formatPercent } from '@/features/admin/dashboard-meta';
import { questionPath } from '@/features/question-bank/paths';
import { SKILL_META } from '@/features/question-bank/toeic';
import { cn } from '@/lib/utils';
import { OverviewCard, OverviewEmpty } from './OverviewCard';
import { useTranslation } from '@/i18n';

/** Câu trắc nghiệm có tỉ lệ sai cao nhất trong các đề của giáo viên */
export function MostWrongCard({ questions }: { questions: TeacherWrongQuestion[] }) {
  const { t } = useTranslation();
  return (
    <OverviewCard
      id="most-wrong"
      title={t('Câu nhiều học viên sai')}
      hint={t('Câu trắc nghiệm có từ 5 lượt trả lời trong kỳ, không tính bỏ trống')}
    >
      {questions.length === 0 ? (
        <OverviewEmpty icon={CircleHelp}>
          {t('Chưa có câu nào đủ lượt trả lời để thống kê trong kỳ này.')}
        </OverviewEmpty>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {questions.map((item) => {
            const skill = SKILL_META[item.skill];
            return (
              <li key={item.questionId}>
                <Link
                  to={questionPath(item.questionId)}
                  className="group flex items-center gap-3 rounded-xl py-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span
                        className={cn('rounded-full px-2 py-0.5 font-semibold', skill.pill)}
                      >{`${skill.label} Part ${item.part}`}</span>
                      {item.code && <span className="font-medium">{item.code}</span>}
                      <span className="min-w-0 truncate">{item.topicName}</span>
                    </span>
                    <span className="mt-1.5 line-clamp-2 text-sm font-medium text-foreground group-hover:text-primary">
                      {item.excerpt}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-bold text-destructive tabular-nums">
                      {formatPercent(item.wrongPercent)}
                    </span>
                    <span className="block text-xs text-muted-foreground tabular-nums">
                      {t('sai {{wrong}}/{{answered}}', {
                        wrong: formatNumber(item.wrong),
                        answered: formatNumber(item.answered),
                      })}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-subtle" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </OverviewCard>
  );
}

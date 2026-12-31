import { Link } from 'react-router';
import { ChevronRight, CircleCheckBig } from 'lucide-react';
import type { ProgressSkills } from '@/api/generated';
import { SkillPill } from '@/features/question-bank/components/Pills';
import { practiceNowPath } from '@/features/ai-practice/practice-set-meta';
import { PERMISSION, useHasPermission } from '@/features/auth/permissions';
import { cn } from '@/lib/utils';
import { formatPercent } from '../progress-meta';
import { t, useTranslation } from '@/i18n';

interface WeakTopicsCardProps {
  data: Pick<ProgressSkills, 'weakTopics' | 'minTopicQuestions' | 'weakAccuracy'>;
  title?: string;
  /** Số chủ đề hiện tối đa (Trang chủ hiện ít hơn) */
  limit?: number;
  className?: string;
}

/**
 * Chủ đề làm sai nhiều (tính bằng số liệu, chưa phải AI); "Luyện ngay" mở trang tạo bộ luyện tập chọn
 * sẵn chủ đề (không có quyền tạo bộ thì mở danh sách đề theo kỹ năng)
 */
export function WeakTopicsCard({
  data,
  title = t('Chủ đề cần luyện thêm'),
  limit,
  className,
}: WeakTopicsCardProps) {
  const { t } = useTranslation();
  const topics = data.weakTopics.slice(0, limit);
  const canCreateSet = useHasPermission(PERMISSION.AI_PRACTICE_CREATE);

  return (
    <section className={cn('flex flex-col surface-card p-5 sm:p-6', className)}>
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {t('Chủ đề đã làm từ {{minTopicQuestions}} câu trở lên và đúng dưới {{weakAccuracy}}%.', {
          minTopicQuestions: data.minTopicQuestions,
          weakAccuracy: data.weakAccuracy,
        })}
      </p>

      {topics.length === 0 ? (
        <div className="mt-5 flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-4 py-8 text-center">
          <CircleCheckBig className="size-7 text-success" />
          <p className="font-semibold text-foreground">{t('Chưa có chủ đề nào cần lo')}</p>
          <p className="text-sm text-muted-foreground">
            {t('Làm thêm bài để có đủ số liệu, hoặc bạn đang làm tốt mọi chủ đề đã luyện.')}
          </p>
        </div>
      ) : (
        <ul className="mt-5 flex flex-1 flex-col gap-3">
          {topics.map((topic) => (
            <li
              key={topic.topicId}
              className="flex items-center justify-between gap-3 rounded-2xl bg-surface-low p-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <SkillPill skill={topic.skill} />
                  <span className="text-xs font-semibold text-muted-foreground">
                    Part {topic.parts.join(', ')}
                  </span>
                </div>
                <h3 className="mt-1.5 font-semibold text-foreground">{topic.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {t('Đúng {{accuracy}} · {{correct}}/{{total}} câu', {
                    accuracy: formatPercent(topic.accuracy),
                    correct: topic.correct,
                    total: topic.total,
                  })}
                  {topic.skipped > 0 &&
                    ` ${t('· bỏ trống {{skipped}}', { skipped: topic.skipped })}`}
                </p>
              </div>
              <Link
                to={practiceNowPath(topic, canCreateSet)}
                aria-label={t('Luyện ngay: {{name}}', { name: topic.name })}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-brand-deep"
              >
                {t('Luyện ngay')}
                <ChevronRight className="size-4" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

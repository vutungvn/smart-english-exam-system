import { Link } from 'react-router';
import { Clock, Layers, Play } from 'lucide-react';
import type { ExamCatalogItem } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { SkillPill } from '@/features/question-bank/components/Pills';
import { cn } from '@/lib/utils';
import { examCover } from '../exam-cover';
import { attemptPath, practiceExamPath, SCALE_META } from '../practice-meta';

/** Thẻ đề trong trang Luyện đề thi */
export function ExamCatalogCard({ exam }: { exam: ExamCatalogItem }) {
  const inProgress = exam.inProgress;
  const noFullAttempts = exam.attemptsLeft === 0;
  const scale = SCALE_META[exam.scoringScale];
  const cover = examCover(exam);
  const Icon = cover.icon;

  return (
    <article className="surface-card flex flex-col overflow-hidden transition-shadow hover:shadow-card-hover">
      <div
        className={cn(
          'flex h-20 items-center justify-between gap-3 px-5 sm:h-24',
          // Hết lượt làm cả đề: bìa tối để phân biệt với đề còn làm được
          noFullAttempts && !inProgress ? 'bg-navy-surface text-white' : cover.className,
        )}
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/20">
          <Icon aria-hidden className="size-5" />
        </span>
        <CoverBadge exam={exam} />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', scale.pill)}>
            {scale.label}
          </span>
          {noFullAttempts && exam.maxAttempts !== null && (
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              Đã dùng {exam.maxAttempts}/{exam.maxAttempts} lượt
            </span>
          )}
        </div>

        <Link
          to={practiceExamPath(exam.id)}
          className="mt-3 line-clamp-2 text-lg font-semibold text-foreground hover:text-brand"
        >
          {exam.title}
        </Link>
        {exam.description && (
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{exam.description}</p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {exam.skills.map((skill) => (
            <SkillPill key={skill} skill={skill} />
          ))}
        </div>

        <div className="mt-auto pt-3">
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-sm text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="size-4" />
              {exam.sectionCount} Part · {exam.questionCount} câu
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" />
              {exam.durationMinutes} phút
            </span>
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <Link
            to={practiceExamPath(exam.id)}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:text-brand-deep"
          >
            Chi tiết
          </Link>
          {inProgress ? (
            <ButtonLink to={attemptPath(inProgress.id)} className="w-auto px-5">
              <Play />
              Làm tiếp
            </ButtonLink>
          ) : (
            // Hết lượt làm cả đề vẫn vào chi tiết để luyện theo Part
            <ButtonLink
              to={practiceExamPath(exam.id)}
              variant={noFullAttempts ? 'secondary' : 'default'}
              className="w-auto px-5"
            >
              {noFullAttempts ? 'Luyện theo Part' : 'Bắt đầu'}
            </ButtonLink>
          )}
        </div>
      </div>
    </article>
  );
}

/** Nhãn trên bìa: đang làm dở, hết lượt, số lượt còn lại */
function CoverBadge({ exam }: { exam: ExamCatalogItem }) {
  const base = 'rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums';
  if (exam.inProgress) {
    return <span className={cn(base, 'bg-warning-soft text-on-warning-soft')}>Đang làm dở</span>;
  }
  if (exam.attemptsLeft === 0) {
    return <span className={cn(base, 'bg-danger-soft text-on-danger-soft')}>Hết lượt</span>;
  }
  return (
    <span className={cn(base, 'bg-white text-foreground')}>
      {exam.maxAttempts === null
        ? 'Không giới hạn lượt'
        : `Còn ${exam.attemptsLeft ?? 0}/${exam.maxAttempts} lượt làm cả đề`}
    </span>
  );
}

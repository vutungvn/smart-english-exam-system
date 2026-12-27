import { useState } from 'react';
import { ArrowRight, Eye, ListRestart, LoaderCircle, Trash2 } from 'lucide-react';
import type { PracticeSetItem } from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { ButtonLink } from '@/components/ButtonLink';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/features/ai-analysis/analysis-meta';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { attemptPath, attemptReviewPath } from '@/features/practice/practice-meta';
import { SkillPill } from '@/features/question-bank/components/Pills';
import { cn } from '@/lib/utils';
import { lastScore, STATUS_META } from '../practice-set-meta';
import { usePracticeSetActions } from '../use-practice-set-actions';
import { useTranslation } from '@/i18n';

/** Danh sách bộ luyện tập kèm thao tác: làm tiếp, xem lại, làm lại, bỏ bộ đang làm dở */
export function PracticeSetList({ items }: { items: PracticeSetItem[] }) {
  const { t } = useTranslation();
  const actions = usePracticeSetActions();
  const [discarding, setDiscarding] = useState<PracticeSetItem | null>(null);

  const closeDialog = () => {
    setDiscarding(null);
    actions.clearError();
  };

  return (
    <>
      {actions.error && !discarding && (
        <div className="mb-3">
          <FormAlert message={actions.error} onClose={actions.clearError} />
        </div>
      )}
      <ul className="divide-y divide-border rounded-2xl bg-surface-low">
        {items.map((item) => (
          <PracticeSetRow
            key={item.id}
            item={item}
            busy={actions.starting}
            onResume={() => actions.resume(item)}
            onRedo={() => void actions.start(item.id)}
            onDiscard={() => setDiscarding(item)}
          />
        ))}
      </ul>

      <AppDialog
        open={discarding !== null}
        onOpenChange={(open) => !open && closeDialog()}
        busy={actions.discarding}
        title={t('Bỏ bộ luyện tập?')}
        description={
          discarding?.attemptCount
            ? t('Bài làm lại đang dở sẽ bị hủy. Bộ và kết quả các lần đã nộp vẫn được giữ.')
            : t(
                'Bộ chưa nộp lần nào sẽ bị xóa, các câu đã trả lời không tính vào số liệu năng lực. Lượt tạo bộ hôm nay không được trả lại.',
              )
        }
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              className="h-11 rounded-xl px-4"
              disabled={actions.discarding}
              onClick={closeDialog}
            >
              {t('Giữ lại')}
            </Button>
            <Button
              type="button"
              disabled={actions.discarding}
              className="h-11 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
              onClick={() => {
                if (!discarding) return;
                void actions.discard(discarding.id).then((ok) => ok && setDiscarding(null));
              }}
            >
              {actions.discarding ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
              {t('Bỏ bộ')}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-muted-foreground">
          {actions.error && <FormAlert message={actions.error} />}
          <p className="font-semibold text-foreground">{discarding?.title}</p>
        </div>
      </AppDialog>
    </>
  );
}

function PracticeSetRow({
  item,
  busy,
  onResume,
  onRedo,
  onDiscard,
}: {
  item: PracticeSetItem;
  busy: boolean;
  onResume: () => void;
  onRedo: () => void;
  onDiscard: () => void;
}) {
  const { t } = useTranslation();
  const can = useCan();
  const canAttempt = can(PERMISSION.ATTEMPT_CREATE);
  const canRedo = canAttempt && can(PERMISSION.AI_PRACTICE_CREATE);
  const canDiscard = can(PERMISSION.AI_PRACTICE_DELETE);
  const canReview = can(PERMISSION.RESULT_VIEW);
  const status = STATUS_META[item.status];
  const score = lastScore(item);
  const unfinished = item.status !== 'SUBMITTED';

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', status.pill)}>
            {t(status.label)}
          </span>
          {item.skills.map((skill) => (
            <SkillPill key={skill} skill={skill} />
          ))}
        </div>
        <p className="mt-1.5 font-semibold wrap-break-word text-foreground">{item.title}</p>
        <p className="mt-0.5 text-xs text-subtle tabular-nums">
          {t('{{questionCount}} câu · tạo lúc {{createdAt}}', {
            questionCount: item.questionCount,
            createdAt: formatDateTime(item.createdAt),
          })}
          {item.attemptCount > 0 &&
            ` ${t('· đã nộp {{attemptCount}} lần', { attemptCount: item.attemptCount })}`}
          {score && (
            <>
              {' '}
              {t('· lần gần nhất')} <span className="font-bold text-foreground">{score}</span>
            </>
          )}
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {unfinished && canDiscard && (
          <Button
            type="button"
            variant="ghost"
            className="h-9 rounded-xl px-3 text-muted-foreground"
            onClick={onDiscard}
          >
            <Trash2 />
            {t('Bỏ')}
          </Button>
        )}
        {item.status === 'IN_PROGRESS' && item.inProgressAttemptId && (
          <ButtonLink to={attemptPath(item.inProgressAttemptId)} className="h-9 w-auto px-4">
            {t('Làm tiếp')}
            <ArrowRight />
          </ButtonLink>
        )}
        {item.status === 'NOT_SUBMITTED' && canAttempt && (
          <Button type="button" className="h-9 rounded-xl px-4" disabled={busy} onClick={onResume}>
            {t('Làm tiếp')}
            <ArrowRight />
          </Button>
        )}
        {item.status === 'SUBMITTED' && item.lastResult && canReview && (
          <ButtonLink
            to={attemptReviewPath(item.lastResult.attemptId)}
            variant="secondary"
            className="h-9 w-auto bg-card px-3 ring-1 ring-border"
          >
            <Eye />
            {t('Xem lại')}
          </ButtonLink>
        )}
        {item.status === 'SUBMITTED' && canRedo && (
          <Button
            type="button"
            variant="secondary"
            className="h-9 rounded-xl bg-card px-3 ring-1 ring-border"
            disabled={busy}
            onClick={onRedo}
          >
            <ListRestart />
            {t('Làm lại')}
          </Button>
        )}
      </div>
    </li>
  );
}

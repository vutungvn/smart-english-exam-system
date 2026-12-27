import { ArrowRight, Layers, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { toApiError } from '@/api/errors';
import { useListPracticeSetsQuery } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { AI_PRACTICE_PATH, newPracticeSetPath } from '@/features/practice/practice-meta';
import { ErrorState } from '@/features/question-bank/components/ListStates';
import { PRACTICE_SET_PREVIEW } from '../practice-set-meta';
import { PracticeSetList } from './PracticeSetList';
import { useTranslation } from '@/i18n';

/** Mục "Bộ luyện tập của tôi" trên trang Phân tích: 5 bộ mới nhất */
export function MyPracticeSetsCard() {
  const { t } = useTranslation();
  const canCreate = useCan()(PERMISSION.AI_PRACTICE_CREATE);
  const { data, error, isLoading, refetch } = useListPracticeSetsQuery(
    { page: 1, limit: PRACTICE_SET_PREVIEW },
    { refetchOnMountOrArgChange: true },
  );
  const items = data?.data ?? [];
  const total = data?.meta.total ?? 0;

  return (
    <section aria-labelledby="practice-sets-title" className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="practice-sets-title"
            className="flex items-center gap-3 text-lg font-bold text-foreground"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-skill-speaking-soft text-skill-speaking-ink">
              <Layers className="size-5" />
            </span>
            {t('Bộ luyện tập của tôi')}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(
              'Bộ câu Listening/Reading chọn theo chủ đề yếu, không tính giờ, tính điểm theo % câu đúng.',
            )}
          </p>
        </div>
        {canCreate && (
          <ButtonLink
            to={newPracticeSetPath()}
            variant="secondary"
            className="h-11 w-auto bg-card px-4 ring-1 ring-border"
          >
            <Plus />
            {t('Tạo bộ mới')}
          </ButtonLink>
        )}
      </div>

      <div className="mt-5">
        {isLoading ? (
          <div aria-busy className="space-y-2">
            {[0, 1].map((key) => (
              <div key={key} className="h-20 animate-pulse rounded-2xl bg-border/60" />
            ))}
          </div>
        ) : error && !data ? (
          <div className="rounded-2xl border border-border">
            <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-8 text-center">
            <p className="font-semibold text-foreground">{t('Chưa có bộ luyện tập nào')}</p>
            <p className="text-sm text-muted-foreground">
              {canCreate
                ? t('Bấm "Luyện ngay" ở một chủ đề yếu, hoặc tạo bộ mới và tự chọn chủ đề.')
                : t('Bộ luyện tập bạn tạo sẽ hiện ở đây.')}
            </p>
          </div>
        ) : (
          <PracticeSetList items={items} />
        )}
      </div>

      {total > PRACTICE_SET_PREVIEW && (
        <Link
          to={AI_PRACTICE_PATH}
          className="mt-4 flex items-center justify-end gap-1 text-sm font-semibold text-primary hover:text-brand"
        >
          {t('Xem tất cả {{total}} bộ', { total })}
          <ArrowRight className="size-4" />
        </Link>
      )}
    </section>
  );
}

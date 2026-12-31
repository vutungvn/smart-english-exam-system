import { useState } from 'react';
import { Layers, Plus } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useListPracticeSetsQuery } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { ANALYSIS_PATH } from '@/features/ai-analysis/analysis-meta';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { newPracticeSetPath } from '@/features/practice/practice-meta';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { PracticeSetList } from '../components/PracticeSetList';
import { PRACTICE_SETS_PAGE_SIZES } from '../practice-set-meta';
import { useTranslation } from '@/i18n';

/** `/app/ai-practice`: mọi bộ luyện tập của học viên, mới nhất trước */
export function PracticeSetsPage() {
  const { t } = useTranslation();
  const canCreate = useCan()(PERMISSION.AI_PRACTICE_CREATE);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<number>(PRACTICE_SETS_PAGE_SIZES[0]);
  const { data, error, isLoading, isFetching, refetch } = useListPracticeSetsQuery(
    { page, limit },
    { refetchOnMountOrArgChange: true },
  );
  const items = data?.data ?? [];
  const meta = data?.meta;

  let body;
  if (isLoading) {
    body = (
      <div aria-busy className="space-y-2 p-4">
        {[0, 1, 2].map((key) => (
          <div key={key} className="h-20 animate-pulse rounded-2xl bg-border/60" />
        ))}
      </div>
    );
  } else if (error && !data) {
    body = <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />;
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={Layers}
        title={t('Chưa có bộ luyện tập nào')}
        description={t(
          'Bộ luyện tập gồm câu Listening/Reading theo chủ đề bạn đang yếu, tạo từ trang Phân tích năng lực.',
        )}
      >
        {canCreate && (
          <ButtonLink to={newPracticeSetPath()} className="h-11 w-auto px-5">
            {t('Tạo bộ luyện tập')}
          </ButtonLink>
        )}
      </EmptyState>
    );
  } else {
    body = (
      <div className={isFetching ? 'p-4 opacity-60 sm:p-5' : 'p-4 sm:p-5'}>
        <PracticeSetList items={items} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <title>{t('Bộ luyện tập của tôi – Smart English Exam')}</title>
      <PageHeader
        breadcrumbs={[
          { label: t('Phân tích năng lực'), to: ANALYSIS_PATH },
          { label: t('Bộ luyện tập của tôi') },
        ]}
        title={t('Bộ luyện tập của tôi')}
        description={t(
          'Các bộ bạn đã tạo, mới nhất trước. Làm lại bao nhiêu lần cũng được, mỗi lần là một bài làm mới.',
        )}
        actions={
          canCreate && (
            <ButtonLink to={newPracticeSetPath()} className="h-11 w-auto px-4">
              <Plus />
              {t('Tạo bộ mới')}
            </ButtonLink>
          )
        }
      />
      <div className="surface-card">{body}</div>
      {meta && meta.totalPages > 1 && (
        <div className="surface-card px-5 py-4 sm:px-6">
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            limit={limit}
            pageSizes={PRACTICE_SETS_PAGE_SIZES}
            onPageChange={setPage}
            onLimitChange={(value) => {
              setLimit(value);
              setPage(1);
            }}
          />
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { FilePlus2, FileUp, Layers, ListChecks, Plus } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useListQuestionsQuery,
  type QuestionSummary,
  useBulkDeleteQuestionsMutation,
} from '@/api/generated';
import { BulkActionBar } from '@/components/bulk/BulkActionBar';
import { BulkDeleteDialog } from '@/components/bulk/BulkDeleteDialog';
import { toOutcome, type BulkOutcome } from '@/components/bulk/bulk-outcome';
import { BulkResultBanner } from '@/components/bulk/BulkResultBanner';
import { useSelection } from '@/components/bulk/use-selection';
import { ButtonLink } from '@/components/ButtonLink';
import { IMPORT_PATH } from '@/features/question-import/import-meta';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { useAppSelector } from '@/hooks/hooks';
import { selectCurrentUser } from '@/store/slice/auth-slice';
import { DeleteQuestionDialog } from '../components/DeleteQuestionDialog';
import { EmptyState, ErrorState, SuccessBanner } from '../components/ListStates';
import { QuestionFilters } from '../components/QuestionFilters';
import { QuestionTable, QuestionTableSkeleton } from '../components/QuestionTable';
import { SkillStatCards } from '../components/SkillStatCards';
import { PAGE_SIZES, toListArg, useQuestionFilters } from '../hooks/use-question-filters';
import { useTranslation } from '@/i18n';

/** Trang tạo/sửa câu gửi kèm thông báo khi quay về danh sách */
export interface QuestionBankLocationState {
  flash?: string;
  /** Trang nhóm: nhóm vừa tạo nhưng tải tệp lỗi */
  mediaError?: string;
}

export function QuestionBankPage() {
  const { t } = useTranslation();
  const user = useAppSelector(selectCurrentUser);
  const location = useLocation();
  const navigate = useNavigate();
  const { filters, update, hasFilters, clear } = useQuestionFilters();
  const { data, error, isLoading, isFetching, refetch } = useListQuestionsQuery(toListArg(filters));
  const [pendingDelete, setPendingDelete] = useState<QuestionSummary | null>(null);
  // Chọn nhiều để xóa: đổi bộ lọc/trang thì bỏ chọn
  const selection = useSelection(JSON.stringify(filters));
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkError, setBulkError] = useState<string>();
  const [outcome, setOutcome] = useState<BulkOutcome>();
  const [bulkDelete, { isLoading: bulkDeleting }] = useBulkDeleteQuestionsMutation();
  const can = useCan();
  const canCreate = can(PERMISSION.QUESTION_CREATE);
  const canDelete = can(PERMISSION.QUESTION_DELETE);

  const confirmBulk = async () => {
    setBulkError(undefined);
    try {
      const { data: result } = await bulkDelete({ ids: [...selection.ids] }).unwrap();
      setBulkOpen(false);
      selection.clear();
      setFlash(undefined);
      setOutcome(toOutcome(result, t('câu hỏi')));
    } catch (err) {
      setBulkError(toApiError(err).message);
    }
  };

  const [flash, setFlash] = useState(
    () => (location.state as QuestionBankLocationState | null)?.flash,
  );
  // Xóa state khỏi lịch sử: tải lại trang không hiện lại thông báo cũ
  useEffect(() => {
    if ((location.state as QuestionBankLocationState | null)?.flash) {
      void navigate({ search: location.search }, { replace: true, state: null });
    }
  }, [location, navigate]);

  const meta = data?.meta;
  // Xóa câu cuối của trang cuối: lùi về trang có dữ liệu thay vì hiện trang rỗng
  useEffect(() => {
    if (meta && meta.totalPages > 0 && filters.page > meta.totalPages) {
      update({ page: meta.totalPages });
    }
  }, [meta, filters.page, update]);

  const questions = data?.data ?? [];
  // Đang lọc theo kỹ năng/Part thì câu mới chọn sẵn kỹ năng/Part đó
  const createSearch = new URLSearchParams();
  if (filters.skill) createSearch.set('skill', filters.skill);
  if (filters.part) createSearch.set('part', String(filters.part));
  const createPath = `/teacher/questions/new${createSearch.size ? `?${createSearch}` : ''}`;

  return (
    <div className="space-y-6">
      <title>{t('Ngân hàng câu hỏi – Smart English Exam')}</title>
      <PageHeader
        title={t('Ngân hàng câu hỏi')}
        description={t('Soạn và quản lý câu hỏi TOEIC 4 kỹ năng dùng để tạo đề thi.')}
        actions={
          <>
            <ButtonLink
              to="/teacher/question-groups"
              variant="secondary"
              className="h-11 w-auto bg-card px-4 ring-1 ring-border"
            >
              <Layers />
              {t('Nhóm câu hỏi')}
            </ButtonLink>
            {canCreate && (
              <>
                <ButtonLink
                  to={IMPORT_PATH}
                  variant="secondary"
                  className="h-11 w-auto bg-card px-4 ring-1 ring-border"
                >
                  <FileUp />
                  {t('Nhập từ tệp')}
                </ButtonLink>
                <ButtonLink to={createPath} className="h-11 w-auto px-4">
                  <Plus />
                  {t('Tạo câu hỏi')}
                </ButtonLink>
              </>
            )}
          </>
        }
      />

      {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}
      {outcome && <BulkResultBanner outcome={outcome} onClose={() => setOutcome(undefined)} />}

      <SkillStatCards selected={filters.skill} onSelect={(skill) => update({ skill })} />

      <QuestionFilters
        filters={filters}
        hasFilters={hasFilters}
        onChange={update}
        onClear={clear}
      />

      <section aria-label={t('Danh sách câu hỏi')} className="overflow-hidden surface-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <ListChecks className="size-5 text-primary" />
            {t('Danh sách câu hỏi')}
          </h2>
          {meta && (
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{meta.total}</span> {t('câu')}
            </span>
          )}
        </div>

        {isLoading ? (
          <QuestionTableSkeleton rows={Math.min(filters.limit, 6)} />
        ) : error && !data ? (
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        ) : questions.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title={t('Không có câu hỏi phù hợp')}
              description={t('Thử bỏ bớt điều kiện lọc hoặc đổi từ khóa tìm kiếm.')}
            >
              <button
                type="button"
                onClick={clear}
                className="h-11 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-accent"
              >
                {t('Xóa bộ lọc')}
              </button>
            </EmptyState>
          ) : (
            <EmptyState
              icon={FilePlus2}
              title={t('Ngân hàng chưa có câu hỏi')}
              description={t('Tạo câu hỏi đầu tiên để bắt đầu xây dựng đề thi TOEIC.')}
            >
              {canCreate && (
                <ButtonLink to={createPath} className="h-11 w-auto px-5">
                  <Plus />
                  {t('Tạo câu hỏi')}
                </ButtonLink>
              )}
            </EmptyState>
          )
        ) : (
          <QuestionTable
            questions={questions}
            currentUserId={user?.id}
            fetching={isFetching}
            onDelete={canDelete ? setPendingDelete : undefined}
            selection={canDelete ? selection : undefined}
          />
        )}

        {meta && meta.total > 0 && (
          <div className="border-t border-border px-5 py-4">
            <Pagination
              page={filters.page}
              totalPages={meta.totalPages}
              limit={filters.limit}
              pageSizes={PAGE_SIZES}
              onPageChange={(page) => update({ page })}
              onLimitChange={(limit) => update({ limit })}
            />
          </div>
        )}
      </section>

      <BulkActionBar
        count={selection.count}
        noun={t('câu hỏi')}
        onClear={selection.clear}
        onDelete={() => {
          setBulkError(undefined);
          setBulkOpen(true);
        }}
      />

      <BulkDeleteDialog
        open={bulkOpen}
        count={selection.count}
        noun={t('câu hỏi')}
        description={t(
          'Câu bị xóa không còn trong ngân hàng. Câu đang nằm trong đề đã xuất bản sẽ được bỏ qua; đề nháp có chứa câu bị xóa sẽ báo lỗi ở màn soạn đề cho tới khi bạn gỡ câu đó.',
        )}
        busy={bulkDeleting}
        error={bulkError}
        onClose={() => setBulkOpen(false)}
        onConfirm={() => void confirmBulk()}
      />

      <DeleteQuestionDialog
        question={pendingDelete}
        onClose={() => setPendingDelete(null)}
        onDeleted={() => {
          setPendingDelete(null);
          setFlash(t('Đã xóa câu hỏi'));
        }}
      />
    </div>
  );
}

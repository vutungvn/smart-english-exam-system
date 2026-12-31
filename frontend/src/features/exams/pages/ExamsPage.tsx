import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { DropdownMenu } from 'radix-ui';
import { Eye, FilePlus2, MoreVertical, PencilRuler, Plus, Trash2 } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useBulkDeleteExamsMutation,
  useCreateExamMutation,
  useDeleteExamMutation,
  useListExamsQuery,
  useListSubjectsQuery,
  type ExamStatus,
  type ExamSummary,
  type ScoringScale,
} from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { BulkActionBar } from '@/components/bulk/BulkActionBar';
import { BulkDeleteDialog } from '@/components/bulk/BulkDeleteDialog';
import { toOutcome, type BulkOutcome } from '@/components/bulk/bulk-outcome';
import { BulkResultBanner } from '@/components/bulk/BulkResultBanner';
import { SelectCheckbox } from '@/components/bulk/SelectCheckbox';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { useSelection, type Selection } from '@/components/bulk/use-selection';
import { FormAlert } from '@/components/form/FormAlert';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/features/profile/format';
import { FilterSelect, SegmentedControl } from '@/features/question-bank/components/FilterControls';
import {
  EmptyState,
  ErrorState,
  SuccessBanner,
} from '@/features/question-bank/components/ListStates';
import { QuestionTableSkeleton } from '@/features/question-bank/components/QuestionTable';
import { cn } from '@/lib/utils';
import { ExamFormDialog } from '../components/ExamFormDialog';
import { ExamStatusPill, ExamTypePill } from '../components/ExamPills';
import { SearchInput } from '../components/SearchInput';
import {
  EXAM_STATUS_META,
  EXAM_STATUSES,
  EXAM_TYPE_META,
  expectedTotal,
  SCALES,
} from '../exam-meta';
import { EXAM_PAGE_SIZES, toExamListArg, useExamFilters } from '../hooks/use-exam-filters';
import { examPath, examPreviewPath } from '../paths';
import { msg, useTranslation } from '@/i18n';

export interface ExamsLocationState {
  flash?: string;
}

export function ExamsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { filters, update, hasFilters, clear } = useExamFilters();
  const { data, error, isLoading, isFetching, refetch } = useListExamsQuery(toExamListArg(filters));
  const subjects = useListSubjectsQuery();
  const toeicId = subjects.data?.data.find((subject) => subject.code === 'TOEIC')?.id;
  const [createExam] = useCreateExamMutation();
  const [deleteExam, { isLoading: deleting }] = useDeleteExamMutation();
  const [creating, setCreating] = useState(0); // đổi key để mở hộp thoại với form mới
  const [pendingDelete, setPendingDelete] = useState<ExamSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string>();
  // Chọn nhiều để xóa: đổi bộ lọc/trang thì bỏ chọn
  const selection = useSelection(JSON.stringify(filters));
  const can = useCan();
  const canCreate = can(PERMISSION.EXAM_CREATE);
  const canDelete = can(PERMISSION.EXAM_DELETE);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkError, setBulkError] = useState<string>();
  const [outcome, setOutcome] = useState<BulkOutcome>();
  const [bulkDelete, { isLoading: bulkDeleting }] = useBulkDeleteExamsMutation();

  const [flash, setFlash] = useState(() => (location.state as ExamsLocationState | null)?.flash);
  useEffect(() => {
    if ((location.state as ExamsLocationState | null)?.flash) {
      void navigate({ search: location.search }, { replace: true, state: null });
    }
  }, [location, navigate]);

  // Xóa đề cuối của trang cuối: lùi về trang còn dữ liệu
  const meta = data?.meta;
  useEffect(() => {
    if (meta && meta.totalPages > 0 && filters.page > meta.totalPages) {
      update({ page: meta.totalPages });
    }
  }, [meta, filters.page, update]);

  const exams = data?.data ?? [];
  const openCreate = () => setCreating((n) => n + 1);

  const confirmBulk = async () => {
    setBulkError(undefined);
    try {
      const { data: result } = await bulkDelete({ ids: [...selection.ids] }).unwrap();
      setBulkOpen(false);
      selection.clear();
      setFlash(undefined);
      setOutcome(toOutcome(result, t('đề thi')));
    } catch (err) {
      setBulkError(toApiError(err).message);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleteError(undefined);
    try {
      await deleteExam(pendingDelete.id).unwrap();
      setPendingDelete(null);
      setFlash(t('Đã xóa đề thi'));
    } catch (err) {
      const apiError = toApiError(err);
      if (apiError.code === 'EXAM_NOT_FOUND') {
        setPendingDelete(null);
        return;
      }
      setDeleteError(apiError.message);
    }
  };

  return (
    <div className="space-y-6">
      <title>{t('Đề thi – Smart English Exam')}</title>
      <PageHeader
        title={t('Đề thi')}
        description={t('Soạn đề từ ngân hàng câu hỏi, kiểm tra cấu trúc và xuất bản cho học viên.')}
        actions={
          canCreate && (
            <Button
              type="button"
              onClick={openCreate}
              disabled={!toeicId}
              className="h-11 rounded-xl px-4 font-semibold"
            >
              <Plus />
              {t('Tạo đề thi')}
            </Button>
          )
        }
      />

      {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}
      {outcome && <BulkResultBanner outcome={outcome} onClose={() => setOutcome(undefined)} />}

      <section
        aria-label={t('Bộ lọc đề thi')}
        className="flex flex-col gap-3 surface-card p-4 sm:p-5 xl:flex-row xl:items-center"
      >
        <SegmentedControl<ExamStatus>
          label={t('Trạng thái')}
          value={filters.status}
          onChange={(status) => update({ status })}
          options={[
            { label: t('Tất cả') },
            ...EXAM_STATUSES.map((item) => ({
              value: item,
              label: t(EXAM_STATUS_META[item].label),
            })),
          ]}
          className="grid grid-cols-2 sm:flex xl:shrink-0"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px] xl:flex-1">
          <SearchInput
            value={filters.q}
            onSearch={(q) => update({ q })}
            placeholder={t('Tìm theo tên đề…')}
          />
          <div className="[&>div>label]:sr-only">
            <FilterSelect
              label={t('Loại đề')}
              value={filters.scoringScale ?? ''}
              placeholder={t('Mọi loại đề')}
              onChange={(value) =>
                update({ scoringScale: (value || undefined) as ScoringScale | undefined })
              }
            >
              {SCALES.map((item) => (
                <option key={item} value={item}>
                  {t(EXAM_TYPE_META[item].title)}
                </option>
              ))}
            </FilterSelect>
          </div>
        </div>
      </section>

      <section aria-label={t('Danh sách đề')} className="overflow-hidden surface-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <PencilRuler className="size-5 text-primary" />
            {t('Danh sách đề')}
          </h2>
          {meta && (
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{meta.total}</span> {t('đề')}
            </span>
          )}
        </div>

        {isLoading ? (
          <QuestionTableSkeleton rows={4} />
        ) : error && !data ? (
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        ) : exams.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title={t('Không có đề phù hợp')}
              description={t('Thử bỏ bớt điều kiện lọc.')}
            >
              <Button variant="outline" className="h-11 rounded-xl px-4" onClick={clear}>
                {t('Xóa bộ lọc')}
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              icon={FilePlus2}
              title={t('Chưa có đề thi nào')}
              description={t('Tạo đề, thêm các Part rồi chọn câu từ ngân hàng câu hỏi.')}
            >
              {canCreate && (
                <Button className="h-11 rounded-xl px-5" onClick={openCreate} disabled={!toeicId}>
                  <Plus />
                  {t('Tạo đề thi')}
                </Button>
              )}
            </EmptyState>
          )
        ) : (
          <div className={cn('transition-opacity', isFetching && 'opacity-60')}>
            {/* Bảng từ md trở lên; màn hẹp hiện dạng thẻ để không phải cuộn ngang */}
            <ExamTable
              exams={exams}
              onDelete={canDelete ? setPendingDelete : undefined}
              selection={canDelete ? selection : undefined}
            />
            <div className="md:hidden">
              {canDelete && <SelectPageRow exams={exams} selection={selection} />}
              <ul className="divide-y divide-border">
                {exams.map((exam) => (
                  <ExamCard
                    key={exam.id}
                    exam={exam}
                    onDelete={canDelete ? () => setPendingDelete(exam) : undefined}
                    selection={canDelete ? selection : undefined}
                  />
                ))}
              </ul>
            </div>
          </div>
        )}

        {meta && meta.total > 0 && (
          <div className="border-t border-border px-5 py-4">
            <Pagination
              page={filters.page}
              totalPages={meta.totalPages}
              limit={filters.limit}
              pageSizes={EXAM_PAGE_SIZES}
              onPageChange={(page) => update({ page })}
              onLimitChange={(limit) => update({ limit })}
            />
          </div>
        )}
      </section>

      <BulkActionBar
        count={selection.count}
        noun={t('đề')}
        onClear={selection.clear}
        onDelete={() => {
          setBulkError(undefined);
          setBulkOpen(true);
        }}
      />

      <BulkDeleteDialog
        open={bulkOpen}
        count={selection.count}
        noun={t('đề thi')}
        description={t(
          'Đề bị xóa không còn trong danh sách. Bài làm cũ của học viên (nếu có) vẫn được giữ. Đề đang xuất bản sẽ được bỏ qua.',
        )}
        busy={bulkDeleting}
        error={bulkError}
        onClose={() => setBulkOpen(false)}
        onConfirm={() => void confirmBulk()}
      />

      {creating > 0 && toeicId && (
        <ExamFormDialog
          key={creating}
          open
          onOpenChange={(open) => !open && setCreating(0)}
          onSubmit={async (values) => {
            const { data: created } = await createExam({
              subjectId: toeicId,
              title: values.title,
              description: values.description || null,
              scoringScale: values.scoringScale,
              durationMinutes: values.durationMinutes,
              maxAttempts: values.maxAttempts,
              allowPartPractice: values.allowPartPractice,
              shuffleQuestions: values.shuffleQuestions,
            }).unwrap();
            const state: ExamsLocationState = {
              flash: t('Đã tạo đề, hãy thêm các Part và câu hỏi'),
            };
            void navigate(examPath(created.id), { state });
          }}
        />
      )}

      <AppDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDelete(null);
            setDeleteError(undefined);
          }
        }}
        busy={deleting}
        title={t('Xóa đề thi?')}
        description={t(
          'Đề sẽ không còn trong danh sách. Bài làm cũ của học viên (nếu có) vẫn được giữ.',
        )}
        footer={
          <>
            <Button
              variant="outline"
              className="h-11 rounded-xl px-4"
              disabled={deleting}
              onClick={() => setPendingDelete(null)}
            >
              {t('Hủy')}
            </Button>
            <Button
              className="h-11 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              <Trash2 />
              {deleting ? t('Đang xóa…') : t('Xóa đề')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="rounded-xl border-l-4 border-destructive/50 bg-surface-low px-4 py-3 text-sm font-medium text-foreground">
            {pendingDelete?.title}
          </p>
          {deleteError && (
            <FormAlert message={deleteError} onClose={() => setDeleteError(undefined)} />
          )}
        </div>
      </AppDialog>
    </div>
  );
}

/**
 * "7 Part · 194/200 câu" kèm thanh tiến độ với đề LR. Danh sách không có chi tiết phần thi
 * nên đề Speaking/Writing và đề luyện tập chỉ ghi số câu; số chuẩn xem ở màn soạn đề.
 */
function Structure({ exam }: { exam: ExamSummary }) {
  const { t } = useTranslation();
  const expected = expectedTotal(exam);
  const done = expected !== null && exam.questionCount === expected;
  const percent = expected ? Math.min(100, Math.round((exam.questionCount / expected) * 100)) : 0;
  return (
    <div className="min-w-0">
      <p className="text-sm font-semibold whitespace-nowrap text-foreground">
        {exam.sectionCount} Part ·{' '}
        <span className={cn(expected && !done && 'text-on-warning-soft')}>
          {t('{{value}} câu', {
            value: expected ? `${exam.questionCount}/${expected}` : exam.questionCount,
          })}
        </span>
      </p>
      {expected ? (
        <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-background">
          <div
            className={cn('h-full rounded-full', done ? 'bg-success' : 'bg-warning')}
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Đề đang xuất bản không xóa được: ô chọn bị khóa */
const PUBLISHED_REASON = msg('Gỡ xuất bản trước khi xóa');

function deletableIds(exams: ExamSummary[]): string[] {
  return exams.filter((exam) => exam.status !== 'PUBLISHED').map((exam) => exam.id);
}

/** Ô "chọn cả trang" cho dạng thẻ trên màn hẹp */
function SelectPageRow({ exams, selection }: { exams: ExamSummary[]; selection: Selection }) {
  const { t } = useTranslation();
  const ids = deletableIds(exams);
  if (ids.length === 0) return null;
  return (
    <div className="flex items-center gap-1 border-b border-border px-3 py-1.5 text-sm text-muted-foreground">
      <SelectCheckbox
        checked={ids.every((id) => selection.has(id))}
        indeterminate={selection.count > 0}
        label={t('Chọn tất cả đề có thể xóa trong trang')}
        onChange={(checked) => selection.setMany(ids, checked)}
      />
      {t('Chọn tất cả đề chưa xuất bản ({{idsCount}})', { idsCount: ids.length })}
    </div>
  );
}

function ExamTable({
  exams,
  onDelete,
  selection,
}: {
  exams: ExamSummary[];
  /** Bỏ trống khi không có quyền xóa: ẩn ô chọn và mục Xóa */
  onDelete?: (exam: ExamSummary) => void;
  selection?: Selection;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const ids = deletableIds(exams);
  return (
    <div className="relative hidden overflow-x-auto md:block">
      <table className="w-full min-w-200 text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-low text-xs font-semibold whitespace-nowrap text-muted-foreground">
            {selection && (
              <th scope="col" className="w-10 py-1.5 pl-3">
                <SelectCheckbox
                  checked={ids.length > 0 && ids.every((id) => selection.has(id))}
                  indeterminate={selection.count > 0}
                  disabled={ids.length === 0}
                  disabledReason={t('Mọi đề trong trang đang xuất bản')}
                  label={t('Chọn tất cả đề có thể xóa trong trang')}
                  onChange={(checked) => selection.setMany(ids, checked)}
                />
              </th>
            )}
            <th scope="col" className={cn('py-3 pr-4', selection ? 'pl-2' : 'pl-5')}>
              {t('Tên đề')}
            </th>
            <th scope="col" className="px-4 py-3">
              {t('Loại đề')}
            </th>
            <th scope="col" className="px-4 py-3">
              {t('Cấu trúc')}
            </th>
            <th scope="col" className="px-4 py-3">
              {t('Thời gian')}
            </th>
            <th scope="col" className="px-4 py-3">
              {t('Trạng thái')}
            </th>
            <th scope="col" className="px-4 py-3">
              {t('Cập nhật')}
            </th>
            <th scope="col" className="w-14 py-3 pr-5 pl-2">
              <span className="sr-only">{t('Thao tác')}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {exams.map((exam) => (
            <tr
              key={exam.id}
              onClick={() => void navigate(examPath(exam.id))}
              className={cn(
                'cursor-pointer align-middle transition-colors hover:bg-surface-low',
                selection?.has(exam.id) && 'bg-accent/60 hover:bg-accent',
              )}
            >
              {selection && (
                <td className="py-2.5 pl-3">
                  <SelectCheckbox
                    checked={selection.has(exam.id)}
                    disabled={exam.status === 'PUBLISHED'}
                    disabledReason={t(PUBLISHED_REASON)}
                    label={t('Chọn đề {{title}}', { title: exam.title })}
                    onChange={() => selection.toggle(exam.id)}
                  />
                </td>
              )}
              <td className={cn('max-w-sm py-4 pr-4', selection ? 'pl-2' : 'pl-5')}>
                <Link
                  to={examPath(exam.id)}
                  onClick={(event) => event.stopPropagation()}
                  className="line-clamp-1 font-semibold text-foreground outline-none hover:text-brand focus-visible:underline"
                >
                  {exam.title}
                </Link>
                {exam.description && (
                  <p className="mt-0.5 line-clamp-1 text-xs text-subtle">{exam.description}</p>
                )}
              </td>
              <td className="px-4 py-4">
                <ExamTypePill scale={exam.scoringScale} />
              </td>
              <td className="px-4 py-4">
                <Structure exam={exam} />
              </td>
              <td className="px-4 py-4 whitespace-nowrap text-muted-foreground">
                {t('{{durationMinutes}} phút', { durationMinutes: exam.durationMinutes })}
              </td>
              <td className="px-4 py-4">
                <ExamStatusPill status={exam.status} />
              </td>
              <td className="px-4 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                {formatDate(exam.updatedAt)}
              </td>
              <td
                className="py-3 pr-5 pl-2 text-right"
                onClick={(event) => event.stopPropagation()}
              >
                <RowMenu exam={exam} onDelete={onDelete && (() => onDelete(exam))} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExamCard({
  exam,
  onDelete,
  selection,
}: {
  exam: ExamSummary;
  onDelete?: () => void;
  selection?: Selection;
}) {
  const { t } = useTranslation();
  return (
    <li
      className={cn(
        'flex gap-2 py-4 pr-5',
        selection ? 'pl-3' : 'pl-5',
        selection?.has(exam.id) && 'bg-accent/60',
      )}
    >
      {selection && (
        <SelectCheckbox
          checked={selection.has(exam.id)}
          disabled={exam.status === 'PUBLISHED'}
          disabledReason={t(PUBLISHED_REASON)}
          label={t('Chọn đề {{title}}', { title: exam.title })}
          onChange={() => selection.toggle(exam.id)}
        />
      )}
      <div className="min-w-0 flex-1">
        <Link to={examPath(exam.id)} className="line-clamp-2 font-semibold text-foreground">
          {exam.title}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <ExamTypePill scale={exam.scoringScale} />
          <ExamStatusPill status={exam.status} />
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3 text-xs text-subtle">
          <Structure exam={exam} />
          <span>
            {t('{{durationMinutes}} phút · {{updatedAt}}', {
              durationMinutes: exam.durationMinutes,
              updatedAt: formatDate(exam.updatedAt),
            })}
          </span>
        </div>
      </div>
      <RowMenu exam={exam} onDelete={onDelete} />
    </li>
  );
}

const menuItem =
  'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none select-none data-highlighted:bg-accent data-disabled:cursor-not-allowed data-disabled:opacity-50';

function RowMenu({ exam, onDelete }: { exam: ExamSummary; onDelete?: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const published = exam.status === 'PUBLISHED';
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={t('Thao tác với {{title}}', { title: exam.title })}
        className="h-fit rounded-lg p-2 text-subtle transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-primary/30 data-[state=open]:bg-accent"
      >
        <MoreVertical className="size-4" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={16}
          className="z-50 w-52 rounded-xl border border-border bg-card p-1.5 shadow-xl shadow-navy/10 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <DropdownMenu.Item onSelect={() => void navigate(examPath(exam.id))} className={menuItem}>
            <PencilRuler className="size-4 text-subtle" />
            {published ? t('Mở đề') : t('Soạn đề')}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => void navigate(examPreviewPath(exam.id))}
            className={menuItem}
          >
            <Eye className="size-4 text-subtle" />
            {t('Xem trước')}
          </DropdownMenu.Item>
          {onDelete && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.Item
                disabled={published}
                onSelect={onDelete}
                className={cn(menuItem, 'text-destructive data-highlighted:bg-danger-soft')}
              >
                <Trash2 className="size-4" />
                <span className="min-w-0">
                  {t('Xóa đề')}
                  {published && (
                    <span className="block text-[11px] font-normal text-subtle">
                      {t('Gỡ xuất bản trước khi xóa')}
                    </span>
                  )}
                </span>
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Layers, Plus } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useBulkDeleteQuestionGroupsMutation,
  useListQuestionGroupsQuery,
  type QuestionGroupSummary,
  type QuestionStatus,
  type Skill,
} from '@/api/generated';
import { BulkActionBar } from '@/components/bulk/BulkActionBar';
import { BulkDeleteDialog } from '@/components/bulk/BulkDeleteDialog';
import { toOutcome, type BulkOutcome } from '@/components/bulk/bulk-outcome';
import { BulkResultBanner } from '@/components/bulk/BulkResultBanner';
import { SelectCheckbox } from '@/components/bulk/SelectCheckbox';
import { useSelection } from '@/components/bulk/use-selection';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { useAppSelector } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { selectCurrentUser } from '@/store/slice/auth-slice';
import { DeleteGroupDialog } from '../components/DeleteGroupDialog';
import { FilterSelect, SegmentedControl, ToggleSwitch } from '../components/FilterControls';
import { GroupCard, GroupGridSkeleton } from '../components/GroupCard';
import { EmptyState, ErrorState, SuccessBanner } from '../components/ListStates';
import {
  GROUP_PAGE_SIZES,
  toGroupListArg,
  useGroupFilters,
  type GroupFilters,
} from '../hooks/use-group-filters';
import { useGroupCount } from '../hooks/use-question-counts';
import { useToeicTopics } from '../hooks/use-toeic-topics';
import { newGroupPath } from '../paths';
import { GROUP_SKILLS, groupPartsOfSkill, partLabel, SKILL_META, STATUS_META } from '../toeic';
import type { QuestionBankLocationState } from './QuestionBankPage';
import { useTranslation } from '@/i18n';

export function QuestionGroupsPage() {
  const { t } = useTranslation();
  const user = useAppSelector(selectCurrentUser);
  const location = useLocation();
  const navigate = useNavigate();
  const { filters, update, hasFilters, clear } = useGroupFilters();
  const { data, error, isLoading, isFetching, refetch } = useListQuestionGroupsQuery(
    toGroupListArg(filters),
  );
  const [pendingDelete, setPendingDelete] = useState<QuestionGroupSummary | null>(null);
  // Chọn nhiều để xóa: đổi bộ lọc/trang thì bỏ chọn
  const selection = useSelection(JSON.stringify(filters));
  const [bulkOpen, setBulkOpen] = useState(false);
  const [withQuestions, setWithQuestions] = useState(true);
  const [bulkError, setBulkError] = useState<string>();
  const [outcome, setOutcome] = useState<BulkOutcome>();
  const [bulkDelete, { isLoading: bulkDeleting }] = useBulkDeleteQuestionGroupsMutation();
  const can = useCan();
  const canCreate = can(PERMISSION.QUESTION_CREATE);
  const canDelete = can(PERMISSION.QUESTION_DELETE);

  // Thông báo do trang khác gửi qua state (tạo/xóa nhóm), xóa khỏi lịch sử để tải lại không hiện lại
  const [flash, setFlash] = useState(
    () => (location.state as QuestionBankLocationState | null)?.flash,
  );
  useEffect(() => {
    if ((location.state as QuestionBankLocationState | null)?.flash) {
      void navigate({ search: location.search }, { replace: true, state: null });
    }
  }, [location, navigate]);

  const meta = data?.meta;
  useEffect(() => {
    if (meta && meta.totalPages > 0 && filters.page > meta.totalPages) {
      update({ page: meta.totalPages });
    }
  }, [meta, filters.page, update]);

  const groups = data?.data ?? [];
  const createPath = newGroupPath({ skill: filters.skill, part: filters.part });
  const myIds = groups.filter((group) => group.author.id === user?.id).map((group) => group.id);
  const selectedQuestions = groups
    .filter((group) => selection.has(group.id))
    .reduce((sum, group) => sum + group.questionCount, 0);
  const allMineSelected = myIds.length > 0 && myIds.every((id) => selection.has(id));

  const openBulk = () => {
    setWithQuestions(true);
    setBulkError(undefined);
    setBulkOpen(true);
  };

  const confirmBulk = async () => {
    setBulkError(undefined);
    try {
      const { data: result } = await bulkDelete({
        ids: [...selection.ids],
        withQuestions,
      }).unwrap();
      setBulkOpen(false);
      selection.clear();
      setFlash(undefined);
      setOutcome(
        toOutcome(
          result,
          t('nhóm'),
          result.deletedQuestions > 0
            ? ` ${t('và {{deletedQuestions}} câu hỏi trong nhóm', { deletedQuestions: result.deletedQuestions })}`
            : '',
        ),
      );
    } catch (err) {
      setBulkError(toApiError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <title>{t('Nhóm câu hỏi – Smart English Exam')}</title>
      <PageHeader
        title={t('Nhóm câu hỏi')}
        description={t(
          'Đoạn hội thoại, bài nói, đoạn văn dùng chung cho nhiều câu hỏi (Listening Part 3–4, Reading Part 6–7, Speaking Part 4).',
        )}
        actions={
          canCreate && (
            <ButtonLink to={createPath} className="h-11 w-auto px-4">
              <Plus />
              {t('Tạo nhóm câu')}
            </ButtonLink>
          )
        }
      />

      {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}
      {outcome && <BulkResultBanner outcome={outcome} onClose={() => setOutcome(undefined)} />}

      <GroupFilterCard
        filters={filters}
        hasFilters={hasFilters}
        onChange={update}
        onClear={clear}
      />

      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold text-foreground">
          <Layers className="size-5 text-primary" />
          {t('Danh sách nhóm câu hỏi')}
        </h2>
        {meta && (
          <span aria-live="polite" className="text-sm font-semibold text-foreground">
            {t('Tổng {{total}} nhóm', { total: meta.total })}
          </span>
        )}
      </div>

      {isLoading ? (
        <GroupGridSkeleton count={Math.min(filters.limit, 6)} />
      ) : error && !data ? (
        <div className="surface-card">
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        </div>
      ) : groups.length === 0 ? (
        <div className="surface-card">
          {hasFilters || filters.mine ? (
            <EmptyState
              title={t('Không có nhóm phù hợp')}
              description={t('Thử bỏ bớt điều kiện lọc.')}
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
              icon={Layers}
              title={t('Chưa có nhóm câu nào')}
              description={t(
                'Tạo nhóm cho đoạn hội thoại, bài nói hoặc đoạn văn, rồi thêm các câu hỏi dùng chung nội dung đó.',
              )}
            >
              {canCreate && (
                <ButtonLink to={createPath} className="h-11 w-auto px-5">
                  <Plus />
                  {t('Tạo nhóm câu')}
                </ButtonLink>
              )}
            </EmptyState>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {canDelete && myIds.length > 0 && (
            <div className="flex items-center gap-1 rounded-2xl bg-card shadow-card px-3 py-1.5 text-sm">
              <SelectCheckbox
                checked={allMineSelected}
                indeterminate={selection.count > 0}
                label={t('Chọn tất cả nhóm của bạn trong trang')}
                onChange={(checked) => selection.setMany(myIds, checked)}
              />
              <span className="text-muted-foreground">
                {t('Chọn tất cả nhóm của bạn trong trang ({{myIdsCount}})', {
                  myIdsCount: myIds.length,
                })}
              </span>
            </div>
          )}
          <div
            aria-busy={isFetching}
            className={cn(
              'grid grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 xl:grid-cols-3',
              isFetching && 'opacity-60',
            )}
          >
            {groups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                mine={group.author.id === user?.id}
                onDelete={() => setPendingDelete(group)}
                selected={canDelete ? selection.has(group.id) : undefined}
                onSelect={canDelete ? () => selection.toggle(group.id) : undefined}
              />
            ))}
          </div>
        </div>
      )}

      {meta && meta.total > 0 && (
        <div className="surface-card px-5 py-4">
          <Pagination
            page={filters.page}
            totalPages={meta.totalPages}
            limit={filters.limit}
            pageSizes={GROUP_PAGE_SIZES}
            onPageChange={(page) => update({ page })}
            onLimitChange={(limit) => update({ limit })}
          />
        </div>
      )}

      <BulkActionBar
        count={selection.count}
        noun={t('nhóm')}
        onClear={selection.clear}
        onDelete={openBulk}
      />

      <BulkDeleteDialog
        open={bulkOpen}
        count={selection.count}
        noun={t('nhóm câu')}
        description={t(
          'Nhóm bị xóa không còn trong danh sách. Nhóm có câu đang nằm trong đề đã xuất bản sẽ được bỏ qua.',
        )}
        busy={bulkDeleting}
        error={bulkError}
        onClose={() => setBulkOpen(false)}
        onConfirm={() => void confirmBulk()}
      >
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-low px-4 py-3">
          <input
            type="checkbox"
            checked={withQuestions}
            onChange={(event) => setWithQuestions(event.target.checked)}
            className="mt-0.5 size-4 rounded accent-destructive"
          />
          <span className="text-sm">
            <span className="block font-semibold text-foreground">
              {t('Xóa cả các câu trong nhóm (tổng {{selectedQuestions}} câu)', {
                selectedQuestions,
              })}
            </span>
            <span className="text-muted-foreground">
              {t('Bỏ tích thì chỉ xóa được nhóm chưa có câu, nhóm còn câu sẽ được bỏ qua.')}
            </span>
          </span>
        </label>
      </BulkDeleteDialog>

      <DeleteGroupDialog
        group={
          pendingDelete && {
            id: pendingDelete.id,
            title: `${SKILL_META[pendingDelete.skill].label} · Part ${pendingDelete.part} – ${pendingDelete.topic.name}`,
            questionCount: pendingDelete.questionCount,
          }
        }
        onClose={() => setPendingDelete(null)}
        onDeleted={() => {
          setPendingDelete(null);
          setFlash(t('Đã xóa nhóm câu'));
        }}
      />
    </div>
  );
}

interface GroupFilterCardProps {
  filters: GroupFilters;
  hasFilters: boolean;
  onChange: (patch: Partial<GroupFilters>) => void;
  onClear: () => void;
}

function GroupFilterCard({ filters, hasFilters, onChange, onClear }: GroupFilterCardProps) {
  const { t } = useTranslation();
  const { topics, isLoading: topicsLoading } = useToeicTopics(filters.skill, filters.part);

  return (
    <section aria-label={t('Bộ lọc nhóm câu')} className="space-y-4 surface-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SegmentedControl<Skill>
          label={t('Kỹ năng')}
          value={filters.skill}
          onChange={(skill) => onChange({ skill })}
          options={[
            { label: <SkillCountLabel label={t('Tất cả')} mine={filters.mine} /> },
            ...GROUP_SKILLS.map((skill) => ({
              value: skill,
              label: (
                <SkillCountLabel
                  label={SKILL_META[skill].label}
                  skill={skill}
                  mine={filters.mine}
                />
              ),
            })),
          ]}
          className="grid grid-cols-2 sm:flex"
        />
        <ToggleSwitch
          label={t('Chỉ nhóm của tôi')}
          checked={filters.mine}
          onChange={(mine) => onChange({ mine })}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto] lg:items-end">
        <FilterSelect
          label="Part"
          value={filters.part ? String(filters.part) : ''}
          disabled={!filters.skill}
          onChange={(value) => onChange({ part: value ? Number(value) : undefined })}
          placeholder={filters.skill ? t('Tất cả Part') : t('Chọn kỹ năng trước')}
        >
          {filters.skill &&
            groupPartsOfSkill(filters.skill).map((rule) => (
              <option key={rule.part} value={rule.part}>
                {partLabel(rule)}
              </option>
            ))}
        </FilterSelect>
        <FilterSelect
          label={t('Chủ đề')}
          value={filters.topicId ?? ''}
          disabled={!filters.skill || topicsLoading}
          onChange={(value) => onChange({ topicId: value || undefined })}
          placeholder={
            !filters.skill
              ? t('Chọn kỹ năng trước')
              : topicsLoading
                ? t('Đang tải…')
                : t('Tất cả chủ đề')
          }
        >
          {topics.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          label={t('Trạng thái')}
          value={filters.status ?? ''}
          onChange={(value) => onChange({ status: (value || undefined) as QuestionStatus })}
          placeholder={t('Mọi trạng thái')}
        >
          {(Object.keys(STATUS_META) as QuestionStatus[]).map((key) => (
            <option key={key} value={key}>
              {t(STATUS_META[key].label)}
            </option>
          ))}
        </FilterSelect>
        <button
          type="button"
          onClick={onClear}
          disabled={!hasFilters}
          className="h-11 rounded-xl px-4 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-destructive disabled:pointer-events-none disabled:opacity-40"
        >
          {t('Xóa bộ lọc')}
        </button>
      </div>
    </section>
  );
}

function SkillCountLabel({ label, skill, mine }: { label: string; skill?: Skill; mine: boolean }) {
  const count = useGroupCount(skill, mine);
  return (
    <>
      {label}
      <span className="ml-1.5 text-xs font-normal tabular-nums opacity-75">{count ?? '–'}</span>
    </>
  );
}

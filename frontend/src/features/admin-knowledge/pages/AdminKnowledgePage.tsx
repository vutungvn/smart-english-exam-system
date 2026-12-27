import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { EyeOff, LibraryBig, Plus, Trash2 } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useDeleteKnowledgeNoteMutation,
  useListKnowledgeNotesQuery,
  useRetryKnowledgeNoteMutation,
  useUpdateKnowledgeNoteMutation,
  type KnowledgeNoteCategory,
  type KnowledgeNoteItem,
  type KnowledgeNoteStatus,
  type Skill,
} from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { FormAlert } from '@/components/form/FormAlert';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/features/admin-subjects/components/ConfirmDialog';
import { SearchInput } from '@/features/exams/components/SearchInput';
import { FilterSelect } from '@/features/question-bank/components/FilterControls';
import {
  EmptyState,
  ErrorState,
  SuccessBanner,
} from '@/features/question-bank/components/ListStates';
import { SKILL_META, SKILLS } from '@/features/question-bank/toeic';
import { KnowledgeStatCards } from '../components/KnowledgeStatCards';
import { NoteList, NoteListSkeleton, type NoteAction } from '../components/NoteList';
import { SearchTryCard } from '../components/SearchTryCard';
import { PAGE_SIZES, toListArg, useNoteFilters } from '../hooks/use-note-filters';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  NEW_NOTE_PATH,
  STATUS_META,
  STATUSES,
  type FlashState,
} from '../labels';
import { useTranslation } from '@/i18n';

/** Còn ghi chú đang xử lý thì tự tải lại để trạng thái đổi mà không cần F5 */
const POLL_MS = 5_000;

/** Trang Kho kiến thức `/admin/knowledge` (SPRINT-64): ghi chú chatbot dùng để trả lời học viên */
export function AdminKnowledgePage() {
  const { t } = useTranslation();
  const location = useLocation();
  const { filters, filtered, update, clear } = useNoteFilters();
  const [polling, setPolling] = useState(false);
  const pollingInterval = polling ? POLL_MS : 0;
  const { data, error, isLoading, isFetching, refetch } = useListKnowledgeNotesQuery(
    toListArg(filters),
    { refetchOnMountOrArgChange: true, pollingInterval },
  );
  const [updateNote, updating] = useUpdateKnowledgeNoteMutation();
  const [deleteNote, deleting] = useDeleteKnowledgeNoteMutation();
  const [retryNote] = useRetryKnowledgeNoteMutation();
  const [flash, setFlash] = useState((location.state as FlashState | null)?.flash);
  const [failure, setFailure] = useState<string>();
  const [confirming, setConfirming] = useState<{
    action: 'toggle' | 'delete';
    note: KnowledgeNoteItem;
  } | null>(null);
  const [confirmError, setConfirmError] = useState<string>();

  const notes = data?.data ?? [];
  const meta = data?.meta;
  const processing = notes.some((note) => note.status === 'PROCESSING');
  if (processing !== polling) setPolling(processing);

  // Đang ở trang cuối mà số ghi chú giảm (vừa xóa): lùi về trang có dữ liệu
  useEffect(() => {
    if (meta && meta.totalPages > 0 && filters.page > meta.totalPages) {
      update({ page: meta.totalPages });
    }
  }, [meta, filters.page, update]);

  const toggle = async (note: KnowledgeNoteItem) => {
    await updateNote({
      id: note.id,
      updateKnowledgeNoteDto: { isActive: !note.isActive, updatedAt: note.updatedAt },
    }).unwrap();
    return note.isActive
      ? t('Đã tắt "{{title}}"', { title: note.title })
      : t('Đã bật lại "{{title}}", đang xử lý', { title: note.title });
  };
  /** Chạy thao tác, báo kết quả; trả về true nếu thành công */
  const run = async (work: () => Promise<string>, onError: (message: string) => void) => {
    try {
      const message = await work();
      setFailure(undefined);
      setFlash(message);
      return true;
    } catch (cause) {
      const apiError = toApiError(cause);
      if (apiError.code === 'VERSION_CONFLICT') void refetch();
      onError(
        apiError.code === 'VERSION_CONFLICT'
          ? t('Ghi chú vừa được sửa ở nơi khác, danh sách đã tải lại. Hãy thử lại.')
          : apiError.message,
      );
      return false;
    }
  };

  const onAction = (action: NoteAction, note: KnowledgeNoteItem) => {
    setFlash(undefined);
    if (action === 'retry') {
      void run(async () => {
        await retryNote(note.id).unwrap();
        return t('Đang thử lại "{{title}}"', { title: note.title });
      }, setFailure);
    } else if (action === 'toggle' && !note.isActive) {
      void run(() => toggle(note), setFailure);
    } else {
      setConfirmError(undefined);
      setConfirming({ action, note });
    }
  };
  const confirm = async () => {
    if (!confirming) return;
    const { action, note } = confirming;
    const done = await run(async () => {
      if (action === 'toggle') return toggle(note);
      await deleteNote(note.id).unwrap();
      return t('Đã xóa "{{title}}"', { title: note.title });
    }, setConfirmError);
    if (done) setConfirming(null);
  };
  const isDelete = confirming?.action === 'delete';

  return (
    <div className="space-y-6">
      <title>{t('Kho kiến thức – Smart English Exam')}</title>
      <PageHeader
        title={t('Kho kiến thức')}
        description={t(
          'Ghi chú ngữ pháp, từ vựng, chiến lược làm bài để trợ giảng AI tra cứu khi trả lời học viên.',
        )}
        actions={
          <ButtonLink to={NEW_NOTE_PATH} className="w-auto px-4">
            <Plus />
            {t('Thêm ghi chú')}
          </ButtonLink>
        }
      />

      {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}
      {failure && <FormAlert message={failure} onClose={() => setFailure(undefined)} />}

      <KnowledgeStatCards pollingInterval={pollingInterval} />
      <SearchTryCard />

      <section aria-label={t('Danh sách ghi chú')} className="overflow-hidden surface-card">
        <div className="space-y-4 border-b border-border px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <LibraryBig className="size-5 text-primary" />
              {t('Ghi chú')}
            </h2>
            {meta && (
              <span className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{meta.total}</span> {t('ghi chú')}
              </span>
            )}
          </div>
          <SearchInput
            value={filters.q}
            onSearch={(q) => update({ q })}
            placeholder={t('Tìm theo tiêu đề…')}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <FilterSelect
              label={t('Nhóm')}
              value={filters.category ?? ''}
              placeholder={t('Tất cả')}
              onChange={(value) =>
                update({ category: (value || undefined) as KnowledgeNoteCategory | undefined })
              }
            >
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {t(CATEGORY_LABELS[value])}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label={t('Kỹ năng')}
              value={filters.skill ?? ''}
              placeholder={t('Tất cả')}
              onChange={(value) => update({ skill: (value || undefined) as Skill | undefined })}
            >
              {SKILLS.map((value) => (
                <option key={value} value={value}>
                  {SKILL_META[value].label}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label={t('Trạng thái')}
              value={filters.status ?? ''}
              placeholder={t('Tất cả')}
              onChange={(value) =>
                update({ status: (value || undefined) as KnowledgeNoteStatus | undefined })
              }
            >
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(STATUS_META[value].label)}
                </option>
              ))}
            </FilterSelect>
          </div>
        </div>

        {isLoading ? (
          <NoteListSkeleton />
        ) : error && !data ? (
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        ) : notes.length === 0 ? (
          filtered ? (
            <EmptyState
              title={t('Không có ghi chú phù hợp')}
              description={t('Thử đổi từ khóa hoặc bỏ bớt điều kiện lọc.')}
            >
              <Button variant="outline" className="h-11 rounded-xl px-4" onClick={clear}>
                {t('Xóa bộ lọc')}
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              icon={LibraryBig}
              title={t('Chưa có ghi chú')}
              description={t(
                'Thêm ghi chú đầu tiên để trợ giảng AI trả lời dựa trên tài liệu của hệ thống.',
              )}
            />
          )
        ) : (
          // Tự tải lại theo nhịp thì không làm mờ danh sách
          <NoteList notes={notes} fetching={isFetching && !polling} onAction={onAction} />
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

      <ConfirmDialog
        open={confirming !== null}
        title={isDelete ? t('Xóa ghi chú?') : t('Tắt ghi chú?')}
        description={confirming?.note.title ?? ''}
        confirmLabel={isDelete ? t('Xóa ghi chú') : t('Tắt ghi chú')}
        icon={isDelete ? <Trash2 /> : <EyeOff />}
        tone="danger"
        busy={updating.isLoading || deleting.isLoading}
        error={confirmError}
        onClose={() => setConfirming(null)}
        onConfirm={() => void confirm()}
      >
        <p>
          {isDelete
            ? t('Không khôi phục lại được. Nếu chỉ muốn tạm ngừng, hãy tắt ghi chú.')
            : t('Chatbot ngừng dùng ghi chú này ngay. Bạn có thể bật lại bất cứ lúc nào.')}
        </p>
      </ConfirmDialog>
    </div>
  );
}

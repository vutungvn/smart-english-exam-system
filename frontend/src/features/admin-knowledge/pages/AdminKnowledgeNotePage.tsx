import { useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query';
import { FileX } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useGetKnowledgeNoteQuery, type KnowledgeNoteDetail } from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/features/profile/format';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { NoteForm } from '../components/NoteForm';
import { NoteStatusBadge } from '../components/NoteStatusBadge';
import { KNOWLEDGE_PATH, STATUS_META } from '../labels';
import { useTranslation } from '@/i18n';

/** Trang thêm `/admin/knowledge/new` và sửa `/admin/knowledge/:id` một ghi chú */
export function AdminKnowledgeNotePage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data, error, isLoading, refetch } = useGetKnowledgeNoteQuery(id ?? skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const latest = data?.data;
  const [dirty, setDirty] = useState(false);
  // Bản đang sửa. Có bản mới từ server khi đang gõ dở thì giữ nguyên, lưu sẽ báo xung đột
  const [editing, setEditing] = useState<KnowledgeNoteDetail>();
  if (latest && latest !== editing && (!dirty || editing?.id !== latest.id)) setEditing(latest);

  const saved = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !saved.current && currentLocation.pathname !== nextLocation.pathname,
  );

  const onSaved = (message: string) => {
    saved.current = true;
    void navigate(KNOWLEDGE_PATH, { state: { flash: message } });
  };
  const onReload = async () => {
    const result = await refetch();
    if (result.data) setEditing(result.data.data);
  };

  const title = id ? t('Sửa ghi chú') : t('Thêm ghi chú');
  const note = id ? editing : null;
  const apiError = error ? toApiError(error) : undefined;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <title>{`${title} – Smart English Exam`}</title>
      <PageHeader
        backTo={{ label: t('Kho kiến thức'), to: KNOWLEDGE_PATH }}
        title={title}
        description={
          latest ? (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <NoteStatusBadge status={latest.status} />
              {t('{{hint}} · Sửa {{updatedAt}}', {
                hint: t(STATUS_META[latest.status].hint),
                updatedAt: formatDateTime(latest.updatedAt),
              })}
            </span>
          ) : (
            t('Chatbot dùng được sau khi lưu khoảng 1 phút.')
          )
        }
      />

      {id && isLoading ? (
        <div aria-hidden className="h-128 animate-pulse rounded-3xl bg-border/60" />
      ) : note === undefined ? (
        <section className="surface-card">
          {apiError?.code === 'KNOWLEDGE_NOTE_NOT_FOUND' ? (
            <EmptyState
              icon={FileX}
              title={t('Không tìm thấy ghi chú')}
              description={t('Ghi chú đã bị xóa hoặc đường dẫn không đúng.')}
            >
              <ButtonLink to={KNOWLEDGE_PATH} className="w-auto px-5">
                {t('Về danh sách')}
              </ButtonLink>
            </EmptyState>
          ) : (
            <ErrorState
              message={apiError?.message ?? t('Không tải được ghi chú')}
              onRetry={() => void refetch()}
            />
          )}
        </section>
      ) : (
        <NoteForm
          // key: có bản mới thì dựng lại form theo bản đó
          key={note ? `${note.id}:${note.updatedAt}` : 'new'}
          note={note}
          onDirtyChange={setDirty}
          onSaved={onSaved}
          onReload={() => void onReload()}
        />
      )}

      <AppDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title={t('Rời trang khi chưa lưu?')}
        description={t('Nội dung ghi chú đang soạn sẽ mất.')}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              className="h-11 rounded-xl px-4"
              onClick={() => blocker.reset?.()}
            >
              {t('Ở lại')}
            </Button>
            <Button
              type="button"
              className="h-11 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
              onClick={() => blocker.proceed?.()}
            >
              {t('Rời trang')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">{t('Bấm Lưu nếu muốn giữ thay đổi.')}</p>
      </AppDialog>
    </div>
  );
}

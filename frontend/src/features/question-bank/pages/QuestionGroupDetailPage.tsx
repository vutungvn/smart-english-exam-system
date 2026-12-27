import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import {
  Eye,
  EyeOff,
  FileQuestion,
  Info,
  Layers,
  ListPlus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useGetQuestionGroupQuery,
  useRemoveQuestionGroupMediaMutation,
  useUploadQuestionGroupMediaMutation,
  type QuestionGroupDetail,
  type QuestionSummary,
} from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { FormAlert } from '@/components/form/FormAlert';
import { MediaUploadSlot } from '@/components/media/MediaUploadSlot';
import { PageHeader } from '@/components/PageHeader';
import { QuestionMedia } from '@/components/QuestionMedia';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/features/profile/format';
import { useAppSelector } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { selectCurrentUser } from '@/store/slice/auth-slice';
import { ContentLockNotice } from '../components/ContentLockNotice';
import { DeleteGroupDialog } from '../components/DeleteGroupDialog';
import { DeleteQuestionDialog } from '../components/DeleteQuestionDialog';
import { PassageView, TranscriptView } from '../components/GroupContent';
import { EmptyState, ErrorState, SuccessBanner } from '../components/ListStates';
import { DifficultyPill, StatusPill } from '../components/Pills';
import { GROUP_LIST_PATH, groupEditPath, newQuestionPath, questionPath } from '../paths';
import {
  findPartRule,
  groupMediaKinds,
  groupMediaLabel,
  groupMediaOptional,
  groupSize,
  groupSizeLabel,
  SKILL_META,
} from '../toeic';
import type { QuestionBankLocationState } from './QuestionBankPage';
import { useTranslation } from '@/i18n';

/** `/teacher/question-groups/:id`: nội dung dùng chung bên trái, các câu trong nhóm bên phải */
export function QuestionGroupDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { data, error, isLoading, refetch } = useGetQuestionGroupQuery(id);

  if (isLoading) return <DetailSkeleton />;
  if (!data) {
    const apiError = toApiError(error);
    return (
      <div className="surface-card">
        {apiError.code === 'QUESTION_GROUP_NOT_FOUND' || apiError.code === 'VALIDATION_ERROR' ? (
          <EmptyState
            icon={Layers}
            title={t('Không tìm thấy nhóm câu')}
            description={t('Nhóm không tồn tại hoặc đã bị xóa.')}
          >
            <ButtonLink to={GROUP_LIST_PATH} className="h-11 w-auto px-5">
              {t('Về danh sách nhóm')}
            </ButtonLink>
          </EmptyState>
        ) : (
          <ErrorState message={apiError.message} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  return <GroupDetail key={data.data.id} group={data.data} />;
}

function GroupDetail({ group }: { group: QuestionGroupDetail }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAppSelector(selectCurrentUser);
  const mine = group.author.id === user?.id;
  const rule = findPartRule(group.skill, group.part);
  const size = groupSize(group.skill, group.part);
  const skillLabel = SKILL_META[group.skill].label;
  const title = `${skillLabel} · Part ${group.part}${rule ? ` – ${rule.name}` : ''}`;
  const [deletingGroup, setDeletingGroup] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState<QuestionSummary | null>(null);
  // Thông báo do trang tạo nhóm/tạo câu gửi qua state; xóa khỏi lịch sử để tải lại không hiện lại
  const [flash, setFlash] = useState(
    () => (location.state as QuestionBankLocationState | null)?.flash,
  );
  const [mediaError, setMediaError] = useState(
    () => (location.state as QuestionBankLocationState | null)?.mediaError,
  );
  useEffect(() => {
    const state = location.state as QuestionBankLocationState | null;
    if (state?.flash || state?.mediaError) {
      void navigate({ search: location.search }, { replace: true, state: null });
    }
  }, [location, navigate]);
  const addPath = newQuestionPath({ skill: group.skill, part: group.part, groupId: group.id });
  const hasQuestions = group.questionCount > 0;

  return (
    <div className="space-y-6">
      <title>{`${title} – Smart English Exam`}</title>
      <PageHeader
        breadcrumbs={[
          { label: t('Nhóm câu hỏi'), to: GROUP_LIST_PATH },
          { label: `${skillLabel} · Part ${group.part}` },
        ]}
        title={title}
        description={
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <StatusPill status={group.status} />
            <span className="text-foreground">
              {t('Chủ đề:')} <span className="font-semibold">{group.topic.name}</span>
            </span>
            <span className="text-subtle">
              {t('{{value}} tạo · Cập nhật {{updatedAt}}', {
                value: mine ? t('Bạn') : group.author.fullName,
                updatedAt: formatDateTime(group.updatedAt),
              })}
            </span>
          </span>
        }
        actions={
          mine && (
            <>
              <ButtonLink
                to={groupEditPath(group.id)}
                variant="secondary"
                className="h-11 w-auto bg-card px-4 ring-1 ring-border"
              >
                <Pencil />
                {t('Sửa nhóm')}
              </ButtonLink>
              {/* Nhóm còn câu thì hộp thoại xác nhận xóa kèm các câu trong nhóm */}
              <Button
                type="button"
                variant="destructive"
                className="h-11 rounded-xl px-4"
                onClick={() => setDeletingGroup(true)}
              >
                <Trash2 />
                {t('Xóa nhóm')}
              </Button>
            </>
          )
        }
      />

      {!mine && (
        <p className="flex items-start gap-2.5 rounded-2xl border border-primary/20 bg-accent px-4 py-3 text-sm text-foreground">
          <Eye className="mt-0.5 size-4 shrink-0 text-primary" />
          {t(
            'Nhóm của {{fullName}}. Bạn xem được, nhưng chỉ tác giả mới sửa, thêm câu hoặc xóa được.',
            { fullName: group.author.fullName },
          )}
        </p>
      )}

      {mine && group.lock && (
        <ContentLockNotice
          lock={group.lock}
          target="group"
          transcript={group.skill === 'LISTENING'}
        />
      )}

      {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}
      {mediaError && (
        <FormAlert
          message={t(
            'Chưa tải được tệp ({{mediaError}}). Hãy tải lại ở khung "Nội dung dùng chung".',
            { mediaError },
          )}
          onClose={() => setMediaError(undefined)}
        />
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Nhóm đang được làm bài (D29): không tải, gỡ âm thanh/hình ảnh ngay tại đây */}
        <SharedContentCard group={group} size={size} editable={mine && !group.lock} />

        <section className="surface-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-bold text-foreground">{t('Câu hỏi trong nhóm')}</h2>
            <CountPill count={group.questionCount} size={size} />
            {mine && hasQuestions && (
              <ButtonLink to={addPath} className="ml-auto h-11 w-auto px-4">
                <Plus />
                {t('Thêm câu vào nhóm')}
              </ButtonLink>
            )}
          </div>

          {hasQuestions ? (
            <ol className="mt-5 space-y-3">
              {group.questions.map((question) => (
                <QuestionRow
                  key={question.id}
                  question={question}
                  editable={mine}
                  onDelete={() => setPendingQuestion(question)}
                />
              ))}
            </ol>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-border">
              <EmptyState
                icon={FileQuestion}
                title={t('Nhóm chưa có câu hỏi')}
                description={
                  size
                    ? t(
                        'Part {{part}} thường có {{size}} mỗi nhóm. Thêm câu hỏi dùng chung nội dung bên trái.',
                        { part: group.part, size: groupSizeLabel(size) },
                      )
                    : t('Thêm câu hỏi dùng chung nội dung bên trái.')
                }
              >
                {mine && (
                  <ButtonLink to={addPath} className="h-11 w-auto px-5">
                    <ListPlus />
                    {t('Thêm câu đầu tiên')}
                  </ButtonLink>
                )}
              </EmptyState>
            </div>
          )}
        </section>
      </div>

      <DeleteGroupDialog
        group={deletingGroup ? { id: group.id, title, questionCount: group.questionCount } : null}
        onClose={() => setDeletingGroup(false)}
        onDeleted={() => {
          const state: QuestionBankLocationState = { flash: t('Đã xóa nhóm câu') };
          void navigate(GROUP_LIST_PATH, { state });
        }}
      />
      <DeleteQuestionDialog
        question={pendingQuestion}
        onClose={() => setPendingQuestion(null)}
        onDeleted={() => {
          setPendingQuestion(null);
          setFlash(t('Đã xóa câu hỏi khỏi nhóm'));
        }}
      />
    </div>
  );
}

function SharedContentCard({
  group,
  size,
  editable,
}: {
  group: QuestionGroupDetail;
  size?: { min: number; max: number };
  /** Tác giả nhóm: tải lên, thay, gỡ audio/ảnh ngay tại đây */
  editable: boolean;
}) {
  const { t } = useTranslation();
  const listening = group.skill === 'LISTENING';
  const text = listening ? group.transcript : group.passage;
  const [uploadMedia] = useUploadQuestionGroupMediaMutation();
  const [removeMedia] = useRemoveQuestionGroupMediaMutation();
  const kinds = groupMediaKinds(group.skill, group.part);

  return (
    <section className="space-y-5 surface-card p-5 sm:p-6 lg:sticky lg:top-24">
      <h2 className="flex items-center gap-2 font-bold text-foreground">
        <Layers className="size-5 text-primary" />
        {t('Nội dung dùng chung')}
      </h2>

      {kinds.map((kind) => {
        const url = kind === 'audio' ? group.audioUrl : group.imageUrl;
        if (editable) {
          return (
            <MediaUploadSlot
              key={kind}
              kind={kind}
              label={groupMediaLabel(group.skill, group.part, kind)}
              url={url}
              optional={groupMediaOptional(kind)}
              owner={t('nhóm câu')}
              onSelect={(file) => uploadMedia({ id: group.id, kind, body: { file } }).unwrap()}
              onRemove={() => removeMedia({ id: group.id, kind }).unwrap()}
            />
          );
        }
        // Người xem: audio luôn hiện (chưa có thì báo); ảnh tùy chọn nên chỉ hiện khi có
        if (!url && groupMediaOptional(kind)) return null;
        return (
          <QuestionMedia
            key={kind}
            kind={kind}
            url={url}
            label={groupMediaLabel(group.skill, group.part, kind)}
          />
        );
      })}

      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-foreground">
            {listening
              ? t('Lời thoại (transcript)')
              : group.skill === 'SPEAKING'
                ? t('Thông tin cho học viên')
                : t('Đoạn văn')}
          </h3>
        </div>
        {listening && (
          <p className="mb-3 flex items-start gap-2 rounded-xl bg-surface-low px-3 py-2 text-xs text-subtle">
            <EyeOff className="mt-0.5 size-3.5 shrink-0" />
            {t('Học viên chỉ thấy lời thoại ở màn xem lại, không thấy khi đang làm bài.')}
          </p>
        )}
        <div className="max-h-[60vh] overflow-y-auto rounded-2xl border border-border p-4">
          {!text ? (
            <p className="text-sm text-subtle italic">{t('Chưa có nội dung')}</p>
          ) : listening ? (
            <TranscriptView text={text} />
          ) : (
            <PassageView text={text} />
          )}
        </div>
      </div>

      {size && (
        <p className="flex items-start gap-2 text-xs text-subtle">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          {t('Theo định dạng TOEIC, mỗi nhóm Part {{part}} có {{size}} hỏi.', {
            part: group.part,
            size: groupSizeLabel(size),
          })}
        </p>
      )}
    </section>
  );
}

/** "3/3 câu": xanh khi đủ, cam khi còn thiếu hoặc vượt số câu chuẩn */
function CountPill({ count, size }: { count: number; size?: { min: number; max: number } }) {
  const { t } = useTranslation();
  if (!size) {
    return (
      <span className="text-sm text-muted-foreground">{t('{{total}} câu', { total: count })}</span>
    );
  }
  const ok = count >= size.min && count <= size.max;
  const target = size.min === size.max ? `${size.max}` : `${size.min}–${size.max}`;
  return (
    <span
      title={t('Chuẩn TOEIC: {{size}} mỗi nhóm', { size: groupSizeLabel(size) })}
      className={cn(
        'rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums',
        ok ? 'bg-success-soft text-success' : 'bg-warning-soft text-on-warning-soft',
      )}
    >
      {t('{{total}}/{{target}} câu', { total: count, target })}
    </span>
  );
}

function QuestionRow({
  question,
  editable,
  onDelete,
}: {
  question: QuestionSummary;
  editable: boolean;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const path = questionPath(question.id);

  return (
    <li
      onClick={() => void navigate(path)}
      className="flex cursor-pointer items-start gap-4 rounded-2xl border border-border p-4 transition-colors hover:border-primary/30 hover:bg-surface-low"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-brand">
        {question.orderInGroup}
      </span>
      <div className="min-w-0 flex-1">
        <Link
          to={path}
          onClick={(event) => event.stopPropagation()}
          className="line-clamp-3 text-sm font-medium wrap-break-word text-foreground outline-none hover:text-brand focus-visible:underline"
        >
          {question.content}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <DifficultyPill difficulty={question.difficulty} />
          <StatusPill status={question.status} />
        </div>
      </div>
      {editable && (
        <div className="flex shrink-0 gap-1" onClick={(event) => event.stopPropagation()}>
          <Link
            to={path}
            aria-label={t('Sửa câu {{orderInGroup}}', { orderInGroup: question.orderInGroup })}
            className="rounded-lg p-2 text-subtle transition-colors hover:bg-accent hover:text-brand"
          >
            <Pencil className="size-4" />
          </Link>
          <button
            type="button"
            aria-label={t('Xóa câu {{orderInGroup}}', { orderInGroup: question.orderInGroup })}
            onClick={onDelete}
            className="rounded-lg p-2 text-subtle transition-colors hover:bg-danger-soft hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      )}
    </li>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy className="space-y-6">
      <div className="space-y-3">
        <div className="h-4 w-48 animate-pulse rounded bg-border/60" />
        <div className="h-8 w-80 animate-pulse rounded bg-border/60" />
        <div className="h-6 w-96 animate-pulse rounded bg-border/60" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="h-96 animate-pulse surface-card" />
        <div className="h-72 animate-pulse surface-card" />
      </div>
    </div>
  );
}

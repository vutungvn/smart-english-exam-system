import { Link, useSearchParams } from 'react-router';
import {
  ChartColumn,
  ChevronRight,
  ClipboardCheck,
  EyeOff,
  Inbox,
  Loader2,
  UserCheck,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useListTeacherAssessmentsQuery, type TeacherReviewItem } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/Pagination';
import { formatDateTime } from '@/features/practice/practice-meta';
import { FilterSelect, SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { FormAlert } from '@/components/form/FormAlert';
import { cn } from '@/lib/utils';
import {
  GRADING_AGREEMENT_PATH,
  GRADING_PAGE_SIZES,
  gradingDetailPath,
  questionLabel,
  REASON_META,
  SKILL_LABELS,
  type GradingScope,
  type GradingTab,
  type OpenSkill,
} from '../grading-meta';
import { useNextCalibration } from '../use-next-calibration';
import { useTranslation } from '@/i18n';

/** Bộ lọc nằm trên URL: tải lại trang, quay lại từ màn chấm vẫn giữ nguyên */
function useGradingFilters() {
  const [params, setParams] = useSearchParams();
  const filters = {
    tab: (params.get('tab') === 'REVIEWED' ? 'REVIEWED' : 'WAITING') as GradingTab,
    scope: (params.get('scope') === 'MINE' ? 'MINE' : 'ALL') as GradingScope,
    skill: (['SPEAKING', 'WRITING'].includes(params.get('skill') ?? '')
      ? params.get('skill')
      : undefined) as OpenSkill | undefined,
    page: Math.max(1, Number(params.get('page')) || 1),
    limit: GRADING_PAGE_SIZES.includes(Number(params.get('limit')) as 10)
      ? Number(params.get('limit'))
      : GRADING_PAGE_SIZES[1],
  };
  const update = (patch: Partial<typeof filters>) => {
    const next = { ...filters, page: 1, ...patch };
    const search = new URLSearchParams();
    if (next.tab !== 'WAITING') search.set('tab', next.tab);
    if (next.scope !== 'ALL') search.set('scope', next.scope);
    if (next.skill) search.set('skill', next.skill);
    if (next.page > 1) search.set('page', String(next.page));
    if (next.limit !== GRADING_PAGE_SIZES[1]) search.set('limit', String(next.limit));
    setParams(search, { replace: true });
  };
  return { filters, update };
}

/**
 * Hàng đợi "Chấm lại bài" của giáo viên (SPRINT-91): câu Speaking/Writing AI chấm lỗi hoặc học viên
 * yêu cầu chấm lại; mọi giáo viên chấm được mọi đề, lọc "Đề của tôi" khi cần
 */
export function GradingQueuePage() {
  const { t } = useTranslation();
  const { filters, update } = useGradingFilters();
  const { data, error, isLoading, isFetching, refetch } = useListTeacherAssessmentsQuery(filters, {
    refetchOnMountOrArgChange: true,
  });
  const items = data?.data ?? [];
  const meta = data?.meta;
  const waiting = filters.tab === 'WAITING';
  const next = useNextCalibration();

  return (
    <div className="space-y-6">
      <title>{t('Chấm lại bài – Smart English Exam')}</title>
      <PageHeader
        title={t('Chấm lại bài')}
        description={t(
          'Câu Speaking/Writing AI chấm lỗi hoặc học viên yêu cầu giáo viên chấm lại. Điểm giáo viên là điểm chính thức, thay cho điểm AI.',
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <ButtonLink
              to={GRADING_AGREEMENT_PATH}
              variant="secondary"
              className="h-11 w-auto rounded-xl px-4"
            >
              <ChartColumn className="size-4" />
              {t('Độ lệch AI chấm')}
            </ButtonLink>
            <Button
              type="button"
              onClick={() => void next.start({ scope: filters.scope, skill: filters.skill })}
              disabled={next.loading}
              title={t('Chấm ngẫu nhiên một câu AI đã chấm mà chưa thấy điểm AI, để đo độ lệch')}
              className="h-11 rounded-xl px-4"
            >
              {next.loading ? <Loader2 className="animate-spin" /> : <EyeOff />}
              {t('Chấm đối chiếu')}
            </Button>
          </div>
        }
      />

      {next.message && <FormAlert message={next.message} onClose={next.clearMessage} />}

      <section
        aria-label={t('Bộ lọc')}
        className="flex flex-col gap-3 surface-card p-4 sm:p-5 lg:flex-row lg:items-end"
      >
        <SegmentedControl<GradingTab>
          label={t('Trạng thái')}
          value={filters.tab}
          onChange={(tab) => update({ tab: tab ?? 'WAITING' })}
          options={[
            { value: 'WAITING', label: t('Chờ chấm') },
            { value: 'REVIEWED', label: t('Đã chấm') },
          ]}
          className="grid grid-cols-2 sm:flex lg:shrink-0"
        />
        <SegmentedControl<GradingScope>
          label={t('Phạm vi đề')}
          value={filters.scope}
          onChange={(scope) => update({ scope: scope ?? 'ALL' })}
          options={[
            { value: 'ALL', label: t('Mọi đề') },
            { value: 'MINE', label: t('Đề của tôi') },
          ]}
          className="grid grid-cols-2 sm:flex lg:shrink-0"
        />
        <div className="sm:w-56 [&>div>label]:sr-only">
          <FilterSelect
            label={t('Kỹ năng')}
            value={filters.skill ?? ''}
            placeholder={t('Speaking và Writing')}
            onChange={(value) => update({ skill: (value || undefined) as OpenSkill | undefined })}
          >
            {(['SPEAKING', 'WRITING'] as const).map((skill) => (
              <option key={skill} value={skill}>
                {SKILL_LABELS[skill]}
              </option>
            ))}
          </FilterSelect>
        </div>
      </section>

      <section
        aria-label={t('Danh sách câu')}
        aria-busy={isFetching}
        className="overflow-hidden surface-card"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <ClipboardCheck className="size-5 text-primary" />
            {waiting ? t('Câu chờ giáo viên chấm') : t('Câu đã chấm')}
          </h2>
          {meta && (
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{meta.total}</span> {t('câu')}
            </span>
          )}
        </div>

        {isLoading ? (
          <ul aria-hidden className="divide-y divide-border">
            {[0, 1, 2, 3].map((key) => (
              <li key={key} className="px-5 py-4">
                <div className="h-14 animate-pulse rounded-xl bg-background" />
              </li>
            ))}
          </ul>
        ) : error && !data ? (
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={waiting ? t('Không có câu nào chờ chấm') : t('Chưa chấm câu nào')}
            description={
              waiting
                ? t('Câu AI chấm lỗi hoặc học viên yêu cầu chấm lại sẽ hiện ở đây.')
                : t('Các câu giáo viên đã chấm lại sẽ hiện ở đây.')
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <QueueRow key={item.answerId} item={item} />
            ))}
          </ul>
        )}
      </section>

      {meta && meta.total > 0 && (
        <div className="surface-card px-5 py-4 sm:px-6">
          <Pagination
            page={filters.page}
            totalPages={meta.totalPages}
            limit={filters.limit}
            pageSizes={GRADING_PAGE_SIZES}
            onPageChange={(page) => update({ page })}
            onLimitChange={(limit) => update({ limit })}
          />
        </div>
      )}
    </div>
  );
}

function QueueRow({ item }: { item: TeacherReviewItem }) {
  const { t } = useTranslation();
  const reviewed = item.teacherScore !== null;
  return (
    <li>
      <Link
        to={gradingDetailPath(item.answerId)}
        className="flex flex-col gap-3 px-5 py-4 outline-none hover:bg-accent/40 focus-visible:bg-accent sm:flex-row sm:items-center"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {item.reasons.map((reason) => (
              <span
                key={reason}
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                  REASON_META[reason].className,
                )}
              >
                {t(REASON_META[reason].label)}
              </span>
            ))}
            {item.isMyExam && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-primary">
                {t('Đề của tôi')}
              </span>
            )}
          </div>
          <p className="mt-1 truncate font-semibold text-foreground">{item.examTitle}</p>
          <p className="text-sm text-muted-foreground">
            {t('{{skill}} · {{studentCode}} · nộp {{submittedAt}}', {
              skill: questionLabel(item.skill, item.part, item.questionNumber),
              studentCode: item.studentCode,
              submittedAt: formatDateTime(item.submittedAt),
            })}
          </p>
          {item.requestNote && (
            <p className="mt-1 line-clamp-2 text-sm text-skill-speaking-ink italic">
              “{item.requestNote}”
            </p>
          )}
        </div>
        <div className="flex items-center gap-4 sm:shrink-0">
          <div className="text-right text-sm tabular-nums">
            <p className="text-muted-foreground">
              AI:{' '}
              <span className="font-semibold text-foreground">
                {item.aiScore === null ? '—' : `${item.aiScore}/${item.maxScore}`}
              </span>
            </p>
            {reviewed && (
              <p className="flex items-center justify-end gap-1 text-skill-speaking-ink">
                <UserCheck className="size-3.5" />
                <span className="font-semibold">
                  {item.teacherScore}/{item.maxScore}
                </span>
                {item.reviewerName && <span className="truncate">· {item.reviewerName}</span>}
              </p>
            )}
          </div>
          <span className="ml-auto flex items-center gap-1 rounded-xl bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary sm:ml-0">
            {reviewed ? 'Xem' : t('Chấm')}
            <ChevronRight className="size-4" />
          </span>
        </div>
      </Link>
    </li>
  );
}

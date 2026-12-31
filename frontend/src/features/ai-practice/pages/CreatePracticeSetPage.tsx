import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  ArrowRight,
  Check,
  CircleAlert,
  Lightbulb,
  LoaderCircle,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { toApiError } from '@/api/errors';
import {
  useCreatePracticeSetMutation,
  useGetRecommendationsQuery,
  type PracticeRecommendations,
  type PracticeSuggestion,
  type PracticeTopicOption,
  type Skill,
} from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { FormAlert } from '@/components/form/FormAlert';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ANALYSIS_PATH } from '@/features/ai-analysis/analysis-meta';
import { AI_PRACTICE_PATH, attemptPath } from '@/features/practice/practice-meta';
import { formatPercent } from '@/features/progress/progress-meta';
import { ErrorState } from '@/features/question-bank/components/ListStates';
import { SkillPill } from '@/features/question-bank/components/Pills';
import { cn } from '@/lib/utils';
import {
  createBlock,
  filterTopics,
  initialTopics,
  REASON_LABEL,
  toggleTopic,
} from '../practice-set-meta';
import { usePracticeSetActions } from '../use-practice-set-actions';
import { useTranslation } from '@/i18n';

const CARD = 'surface-card p-5 sm:p-6';
const SKILL_GROUPS: { skill: Skill; label: string }[] = [
  { skill: 'LISTENING', label: 'Listening' },
  { skill: 'READING', label: 'Reading' },
];

/**
 * `/app/ai-practice/new?topic=…`: chọn 1–3 chủ đề Listening/Reading và số câu, hệ thống chọn câu
 * theo điểm yếu rồi mở ngay màn làm bài. Mở từ "Luyện ngay" thì chủ đề đó được chọn sẵn
 */
export function CreatePracticeSetPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const topicParam = params.get('topic');
  const { data, error, isLoading, refetch } = useGetRecommendationsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const rec = data?.data;

  let body;
  if (isLoading) {
    body = (
      <div aria-busy className="space-y-6">
        <div className="h-64 animate-pulse surface-card" />
        <div className="h-48 animate-pulse surface-card" />
      </div>
    );
  } else if (!rec) {
    body = (
      <div className="surface-card">
        <ErrorState
          message={error ? toApiError(error).message : t('Không tải được dữ liệu')}
          onRetry={() => void refetch()}
        />
      </div>
    );
  } else {
    // Chủ đề chọn sẵn lấy một lần khi có dữ liệu (key: mở lại từ "Luyện ngay" chủ đề khác)
    body = (
      <CreateForm
        key={topicParam ?? ''}
        rec={rec}
        topicParam={topicParam}
        onRefresh={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <title>{t('Tạo bộ luyện tập – Smart English Exam')}</title>
      <PageHeader
        breadcrumbs={[
          { label: t('Phân tích năng lực'), to: ANALYSIS_PATH },
          { label: t('Bộ luyện tập của tôi'), to: AI_PRACTICE_PATH },
          { label: t('Tạo bộ') },
        ]}
        title={t('Tạo bộ luyện tập')}
        description={t(
          'Chọn chủ đề muốn luyện, hệ thống lấy câu bạn chưa làm trước, rồi câu từng làm sai. Không tính giờ, chấm theo % câu đúng.',
        )}
      />
      {body}
    </div>
  );
}

function CreateForm({
  rec,
  topicParam,
  onRefresh,
}: {
  rec: PracticeRecommendations;
  topicParam: string | null;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string[]>(() => initialTopics(rec, topicParam));
  const [count, setCount] = useState<number>(rec.questionCounts[0] ?? 10);
  const [query, setQuery] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [topicError, setTopicError] = useState<string | null>(null);
  const [createSet, { isLoading: creating }] = useCreatePracticeSetMutation();

  const block = createBlock(rec);
  const byId = useMemo(() => new Map(rec.topics.map((topic) => [topic.topicId, topic])), [rec]);
  const suggested = new Set(rec.suggestions.map((item) => item.topicId));
  const others = filterTopics(
    rec.topics.filter((topic) => !suggested.has(topic.topicId)),
    query,
  );
  const full = selected.length >= rec.maxTopics;
  const advice = rec.advice.filter((item) => selected.includes(item.topicId));

  const toggle = (topicId: string) => {
    setTopicError(null);
    setSelected((current) => toggleTopic(current, topicId, rec.maxTopics));
  };

  const submit = async () => {
    setFormError(null);
    setTopicError(null);
    try {
      const res = await createSet({
        topicIds: selected,
        questionCount: count as 10 | 20 | 30,
      }).unwrap();
      const created = res.data;
      if (created.questionCount < created.requestedCount) {
        toast.info(
          t(
            'Ngân hàng chỉ đủ {{questionCount}} câu cho các chủ đề đã chọn, bộ có {{questionCount}} câu.',
            { questionCount: created.questionCount },
          ),
        );
      }
      void navigate(attemptPath(created.attemptId));
    } catch (cause) {
      const apiError = toApiError(cause);
      const field = apiError.fieldErrors.find((item) => item.field === 'topicIds');
      if (field) setTopicError(field.message);
      else setFormError(apiError.message);
      // Bộ dở, giới hạn ngày vừa đổi (tab khác): tải lại để hiện đúng thông báo
      if (
        apiError.code === 'PRACTICE_SET_IN_PROGRESS' ||
        apiError.code === 'PRACTICE_SET_DAILY_LIMIT'
      ) {
        onRefresh();
      }
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        {block && <BlockNotice block={block} />}

        <section aria-labelledby="suggest-title" className={CARD}>
          <h2
            id="suggest-title"
            className="flex items-center gap-3 text-lg font-bold text-foreground"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
              <Sparkles className="size-5" />
            </span>
            {t('Gợi ý cho bạn')}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('Theo số liệu 90 ngày gần nhất, chủ đề nên luyện trước đứng đầu.')}
          </p>
          {rec.suggestions.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
              {t('Chưa có chủ đề nào cần ưu tiên. Hãy tự chọn chủ đề muốn luyện ở bên dưới.')}
            </p>
          ) : (
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {rec.suggestions.map((item, index) => (
                <li key={item.topicId}>
                  <SuggestionOption
                    rank={index + 1}
                    item={item}
                    checked={selected.includes(item.topicId)}
                    disabled={full && !selected.includes(item.topicId)}
                    onToggle={() => toggle(item.topicId)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="topics-title" className={CARD}>
          <h2 id="topics-title" className="text-lg font-bold text-foreground">
            {t('Chọn chủ đề khác')}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('Chọn tối đa {{maxTopics}} chủ đề cho một bộ, số câu chia đều cho các chủ đề.', {
              maxTopics: rec.maxTopics,
            })}
          </p>
          <label className="relative mt-4 block">
            <span className="sr-only">{t('Tìm chủ đề')}</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('Tìm chủ đề, ví dụ: Từ loại')}
              className="h-11 rounded-xl pl-9"
            />
          </label>
          <div className="mt-4 space-y-5">
            {SKILL_GROUPS.map(({ skill, label }) => {
              const topics = others.filter((topic) => topic.skill === skill);
              if (topics.length === 0) return null;
              return (
                <div key={skill}>
                  <p className="text-xs font-semibold tracking-wide text-subtle uppercase">
                    {label}
                  </p>
                  <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {topics.map((topic) => (
                      <li key={topic.topicId}>
                        <TopicOption
                          topic={topic}
                          checked={selected.includes(topic.topicId)}
                          disabled={full && !selected.includes(topic.topicId)}
                          onToggle={() => toggle(topic.topicId)}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {others.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {query ? t('Không có chủ đề nào khớp từ khóa.') : t('Không còn chủ đề nào khác.')}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Tóm tắt và nút tạo: dính ở cột phải trên màn rộng */}
      <aside className={cn(CARD, 'space-y-5 lg:sticky lg:top-6')}>
        <div>
          <h2 className="font-bold text-foreground">{t('Bộ của bạn')}</h2>
          {selected.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t('Chưa chọn chủ đề nào.')}</p>
          ) : (
            <ol className="mt-3 space-y-2">
              {selected.map((id, index) => {
                const topic = byId.get(id);
                return (
                  <li key={id} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 wrap-break-word text-foreground">
                      {topic?.name ?? t('Chủ đề')}
                    </span>
                    <button
                      type="button"
                      aria-label={t('Bỏ chọn {{name}}', { name: topic?.name ?? t('chủ đề') })}
                      className="rounded-lg p-1 text-subtle hover:bg-accent hover:text-foreground"
                      onClick={() => toggle(id)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          {topicError && (
            <p role="alert" className="mt-2 text-xs font-medium text-destructive">
              {topicError}
            </p>
          )}
        </div>

        <fieldset>
          <legend className="text-sm font-semibold text-foreground">{t('Số câu')}</legend>
          <div role="radiogroup" className="mt-2 grid grid-cols-3 gap-2">
            {rec.questionCounts.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={count === value}
                onClick={() => setCount(value)}
                className={cn(
                  'h-11 rounded-xl border text-sm font-semibold tabular-nums transition-colors',
                  count === value
                    ? 'border-primary bg-accent text-brand'
                    : 'border-border bg-card text-foreground hover:border-primary/40',
                )}
              >
                {t('{{value}} câu', { value })}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-subtle">
            {t('Câu Part 3, 4, 6, 7 lấy nguyên nhóm nên bộ có thể ít hơn vài câu.')}
          </p>
        </fieldset>

        {advice.length > 0 && (
          <div className="space-y-3 rounded-2xl bg-warning-soft p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold text-on-warning-soft">
              <Lightbulb className="size-4" />
              {t('Lời khuyên từ lần phân tích gần nhất')}
            </p>
            {advice.map((item) => (
              <div key={item.topicId} className="space-y-1">
                <p className="font-medium text-foreground">{byId.get(item.topicId)?.name}</p>
                <ul className="list-disc space-y-1 pl-5 text-foreground">
                  {item.actions.map((action) => (
                    <li key={action} className="wrap-break-word">
                      {action}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {formError && <FormAlert message={formError} onClose={() => setFormError(null)} />}

        <div className="space-y-2">
          <Button
            type="button"
            className="h-11 w-full rounded-xl font-semibold"
            disabled={selected.length === 0 || block !== null || creating}
            onClick={() => void submit()}
          >
            {creating ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
            {creating ? t('Đang chọn câu…') : t('Tạo và làm bài')}
          </Button>
          <p className="text-center text-xs text-subtle tabular-nums">
            {t('Hôm nay còn tạo được {{remaining}}/{{limit}} bộ', {
              remaining: rec.quota.remaining,
              limit: rec.quota.limit,
            })}
          </p>
        </div>
      </aside>
    </div>
  );
}

function BlockNotice({ block }: { block: NonNullable<ReturnType<typeof createBlock>> }) {
  const { t } = useTranslation();
  const actions = usePracticeSetActions();
  if (block.kind === 'LIMIT') {
    return (
      <p
        role="status"
        className="flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-on-warning-soft"
      >
        <CircleAlert className="mt-0.5 size-4 shrink-0" />
        {t(
          'Bạn đã tạo đủ {{limit}} bộ luyện tập hôm nay. Từ 0h ngày mai bạn tạo được bộ mới; vẫn làm lại được các bộ đã có.',
          { limit: block.limit },
        )}
      </p>
    );
  }

  const { set } = block;
  return (
    <div
      role="status"
      className="space-y-3 rounded-2xl border border-primary/20 bg-accent/60 px-4 py-3 text-sm text-brand"
    >
      <p className="flex items-start gap-2">
        <CircleAlert className="mt-0.5 size-4 shrink-0" />
        <span>
          {t('Bạn đang có bộ')} <span className="font-semibold">{set.title}</span>{' '}
          {t('chưa nộp. Hãy làm tiếp hoặc bỏ bộ đó trước khi tạo bộ mới.')}
        </span>
      </p>
      {actions.error && <FormAlert message={actions.error} onClose={actions.clearError} />}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          className="h-9 rounded-xl px-3 text-muted-foreground"
          disabled={actions.discarding}
          onClick={() => void actions.discard(set.id)}
        >
          {actions.discarding ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
          {t('Bỏ bộ đó')}
        </Button>
        {set.inProgressAttemptId ? (
          <ButtonLink to={attemptPath(set.inProgressAttemptId)} className="h-9 w-auto px-4">
            {t('Làm tiếp')}
            <ArrowRight />
          </ButtonLink>
        ) : (
          <Button
            type="button"
            className="h-9 rounded-xl px-4"
            disabled={actions.starting}
            onClick={() => actions.resume(set)}
          >
            {t('Làm tiếp')}
            <ArrowRight />
          </Button>
        )}
      </div>
    </div>
  );
}

function OptionBox({
  checked,
  disabled,
  onToggle,
  children,
}: {
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        'flex h-full w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'border-primary bg-accent/60' : 'border-border bg-card hover:border-primary/40',
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border',
          checked ? 'border-primary bg-primary text-white' : 'border-navy-muted bg-card',
        )}
      >
        {checked && <Check className="size-3.5" />}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </button>
  );
}

function SuggestionOption({
  rank,
  item,
  checked,
  disabled,
  onToggle,
}: {
  rank: number;
  item: PracticeSuggestion;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <OptionBox checked={checked} disabled={disabled} onToggle={onToggle}>
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold text-subtle">#{rank}</span>
        <SkillPill skill={item.skill} />
        {item.severity === 'SEVERE' ? (
          <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-destructive">
            {t('Yếu nặng')}
          </span>
        ) : (
          <span className="rounded-full bg-background px-2 py-0.5 text-xs font-semibold text-foreground">
            {t(REASON_LABEL[item.reason])}
          </span>
        )}
      </span>
      <span className="mt-1.5 block font-semibold wrap-break-word text-foreground">
        {item.name}
      </span>
      <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
        {item.accuracy !== null && (
          <>
            {t('Đúng')}{' '}
            <span className="font-bold text-destructive">{formatPercent(item.accuracy)}</span>{' '}
            ·{' '}
          </>
        )}
        {t('{{unseenQuestions}} câu chưa làm / {{activeQuestions}} câu', {
          unseenQuestions: item.unseenQuestions,
          activeQuestions: item.activeQuestions,
        })}
      </span>
    </OptionBox>
  );
}

function TopicOption({
  topic,
  checked,
  disabled,
  onToggle,
}: {
  topic: PracticeTopicOption;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <OptionBox checked={checked} disabled={disabled} onToggle={onToggle}>
      <span className="block text-sm font-medium wrap-break-word text-foreground">
        {topic.name}
      </span>
      <span className="mt-0.5 block text-xs text-subtle tabular-nums">
        {t('{{value}}{{unseenQuestions}}/{{activeQuestions}} câu chưa làm', {
          value:
            topic.accuracy !== null
              ? `${t('Đúng {{accuracy}} ·', { accuracy: formatPercent(topic.accuracy) })} `
              : `${t('Chưa làm ·')} `,
          unseenQuestions: topic.unseenQuestions,
          activeQuestions: topic.activeQuestions,
        })}
      </span>
    </OptionBox>
  );
}

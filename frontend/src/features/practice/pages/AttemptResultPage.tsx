import { useState } from 'react';
import { Navigate, useParams } from 'react-router';
import {
  ArrowLeft,
  Bot,
  CircleCheck,
  CircleMinus,
  CircleX,
  FileSearch,
  History,
  Hourglass,
  Loader2,
  RotateCcw,
  Timer,
  TriangleAlert,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useGetAttemptQuery,
  useGetMyAiQuotasQuery,
  type AttemptResult,
  type GradingProgress,
  type SkillScoreItem,
} from '@/api/generated';
import { BannerPattern } from '@/components/brand/BannerPattern';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { SKILL_META } from '@/features/dashboard/skill-meta';
import { PERMISSION, useHasPermission } from '@/features/auth/permissions';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { cn } from '@/lib/utils';
import { RedoPracticeButton } from '@/features/ai-practice/components/RedoPracticeButton';
import {
  AI_PRACTICE_PATH,
  attemptPath,
  attemptReviewPath,
  attemptScope,
  examHomePath,
  formatDateTime,
  formatTime,
  isPracticeSet,
  PRACTICE_PATH,
  resultsPath,
} from '../practice-meta';
import {
  choiceSummary,
  formatScore,
  GRADING_POLL_MS,
  hasChoice,
  hasOpen,
  isGrading,
  scoreLabel,
} from '../review/review-meta';
import { useTranslation } from '@/i18n';

/** Kết quả sau khi nộp (bản gọn); đáp án từng câu ở trang Xem lại (AttemptReviewPage) */
export function AttemptResultPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const [polling, setPolling] = useState(false);
  // Bài Speaking/Writing đang chờ AI chấm: hỏi lại mỗi 5 giây tới khi chấm xong (hoặc chỉ còn câu chấm lỗi)
  const { data, error, isLoading, refetch } = useGetAttemptQuery(id, {
    refetchOnMountOrArgChange: true,
    pollingInterval: polling ? GRADING_POLL_MS : 0,
    skipPollingIfUnfocused: true,
  });
  const grading = isGrading(data?.data.result);
  if (grading !== polling) setPolling(grading);

  if (isLoading) return <div className="h-96 animate-pulse surface-card" aria-hidden />;
  if (error && !data) {
    return (
      <div className="surface-card">
        <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
      </div>
    );
  }
  if (!data) return null;
  const attempt = data.data;
  if (attempt.status === 'IN_PROGRESS') return <Navigate to={attemptPath(attempt.id)} replace />;
  if (!attempt.result) {
    return (
      <div className="surface-card">
        <EmptyState
          title={t('Bài làm đã hủy')}
          description={t('Bài này đã hủy nên không có kết quả.')}
        >
          <ButtonLink to={examHomePath(attempt.exam)} className="h-11 w-auto px-5">
            {isPracticeSet(attempt.exam) ? t('Về bộ luyện tập') : t('Về đề thi')}
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  const result = attempt.result;
  const practice = isPracticeSet(attempt.exam);
  // Nộp lúc đã hết giờ (đồng hồ ở trình duyệt về 0, hoặc job phía server tự nộp) là bài tự nộp
  const autoSubmitted =
    attempt.expiresAt !== null &&
    new Date(result.submittedAt).getTime() >= new Date(attempt.expiresAt).getTime() - 2000;
  return (
    <div className="space-y-6">
      <title>{t('Kết quả – {{title}}', { title: attempt.exam.title })}</title>
      <PageHeader
        breadcrumbs={[
          practice
            ? { label: t('Bộ luyện tập của tôi'), to: AI_PRACTICE_PATH }
            : { label: t('Luyện đề thi'), to: PRACTICE_PATH },
          { label: attempt.exam.title, to: examHomePath(attempt.exam) },
          { label: t('Kết quả') },
        ]}
        title={t('Kết quả bài làm')}
        description={`${attempt.exam.title} · ${attemptScope(attempt)}`}
      />

      {autoSubmitted && (
        <p className="flex items-center gap-2 rounded-2xl bg-warning-soft px-4 py-3 text-sm font-semibold text-on-warning-soft">
          <Timer className="size-4 shrink-0" />
          {t('Đã hết giờ, hệ thống tự nộp bài với các câu bạn đã trả lời.')}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {result.grading && result.status === 'SUBMITTED' && (
            <GradingCard grading={result.grading} reviewPath={attemptReviewPath(attempt.id)} />
          )}
          {!result.grading && result.pendingOpenCount > 0 && (
            <p className="flex items-start gap-2 rounded-2xl bg-warning-soft px-4 py-3 text-sm text-on-warning-soft">
              <Hourglass className="mt-0.5 size-4 shrink-0" />
              {t(
                '{{pendingOpenCount}} câu Speaking/Writing đang chờ AI chấm. Điểm tổng sẽ cập nhật khi chấm xong.',
                { pendingOpenCount: result.pendingOpenCount },
              )}
            </p>
          )}
          <ScoreHero result={result} />
          <SkillScores skills={result.skillScores} scoring={result.scoring} />
        </div>

        <aside className="surface-card space-y-3 p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold text-foreground">{t('Tiếp theo')}</h2>
          <ButtonLink to={attemptReviewPath(attempt.id)}>
            <FileSearch />
            {hasOpen(result) ? t('Xem lại bài và nhận xét') : t('Xem lại đáp án')}
          </ButtonLink>
          {practice ? (
            <RedoPracticeButton
              setId={attempt.exam.id}
              className="h-11 bg-secondary text-secondary-foreground hover:bg-border"
            />
          ) : (
            <ButtonLink to={examHomePath(attempt.exam)} variant="secondary">
              <RotateCcw />
              {t('Làm lại đề')}
            </ButtonLink>
          )}
          <ButtonLink
            to={practice ? AI_PRACTICE_PATH : PRACTICE_PATH}
            variant="ghost"
            className="bg-surface-low"
          >
            <ArrowLeft />
            {practice ? t('Về bộ luyện tập') : t('Về danh sách đề')}
          </ButtonLink>
          <div className="border-t border-border/60 pt-3">
            <ButtonLink
              to={resultsPath(attempt.exam.id)}
              variant="ghost"
              className="text-brand hover:text-brand-deep"
            >
              <History />
              {practice ? t('Lịch sử làm bộ này') : t('Lịch sử làm đề này')}
            </ButtonLink>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ScoreHero({ result }: { result: AttemptResult }) {
  const { t } = useTranslation();
  const score = formatScore(result);
  const choice = hasChoice(result);
  const open = hasOpen(result);
  // Còn câu chờ AI chấm: tạm hiện % phần trắc nghiệm (đề chỉ có câu mở thì chưa có gì để hiện)
  const choiceTotal = result.correctCount + result.wrongCount + result.skippedCount;
  const partial = choiceTotal
    ? `${Number(((result.correctCount / choiceTotal) * 100).toFixed(2))}%`
    : '—';
  const [value = partial, max] = score?.split(' / ') ?? [];
  // Vòng tròn: % so với thang điểm (điểm quy đổi) hoặc chính tỉ lệ đạt; NaN khi chưa có điểm ("—")
  const percent = Math.round(max ? (Number(value) / Number(max)) * 100 : parseFloat(value));

  const label =
    score !== null
      ? scoreLabel(result)
      : choice
        ? t('Điểm phần trắc nghiệm (tạm tính)')
        : t('{{result}} (đang chấm)', { result: scoreLabel(result) });

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand to-brand-deep p-5 text-white shadow-card sm:p-7">
        <BannerPattern />
        <div className="relative flex items-center justify-between gap-4 sm:gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-navy/35">
                <Trophy className="size-5 text-highlight" />
              </span>
              <p className="text-xs font-semibold">
                {label}
                <span className="mt-0.5 block font-medium text-white/85 tabular-nums">
                  {t('Nộp lúc {{submittedAt}}', {
                    submittedAt: formatDateTime(result.submittedAt),
                  })}
                </span>
              </p>
            </div>
            <p className="mt-3 text-4xl font-bold tracking-tight whitespace-nowrap tabular-nums">
              {value}
              {max && <span className="text-xl"> / {max}</span>}
            </p>
            <p className="mt-2 text-sm text-white/90">
              {choiceSummary(result)}
              {result.scoring !== 'PERCENT' &&
                ` ${t('· Quy đổi theo bảng tham khảo, không phải điểm chính thức của ETS')}`}
            </p>
            {open && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-2xl bg-navy/35 px-3 py-1 text-xs font-semibold">
                <Bot className="size-3.5 shrink-0" />
                {t('Điểm Speaking/Writing là điểm ước lượng do AI chấm')}
              </p>
            )}
          </div>
          {Number.isFinite(percent) && (
            <ScoreGauge
              percent={percent}
              caption={max ? t('Thang {{max}}', { max }) : t('Đạt được')}
            />
          )}
        </div>
      </section>

      {choice && (
        <dl className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <Stat
            icon={CircleCheck}
            label={t('Đúng')}
            value={result.correctCount}
            total={choiceTotal}
            tone="bg-success-soft text-success"
          />
          <Stat
            icon={CircleX}
            label={t('Sai')}
            value={result.wrongCount}
            total={choiceTotal}
            tone="bg-danger-soft text-on-danger-soft"
          />
          <Stat
            icon={CircleMinus}
            label={t('Bỏ trống')}
            value={result.skippedCount}
            total={choiceTotal}
            tone="bg-card text-muted-foreground [&>span]:bg-surface-low"
          />
        </dl>
      )}
    </div>
  );
}

const GAUGE_LENGTH = 2 * Math.PI * 50;

function ScoreGauge({ percent, caption }: { percent: number; caption: string }) {
  return (
    <div
      role="img"
      aria-label={`${percent}%, ${caption}`}
      className="relative size-24 shrink-0 sm:size-32"
    >
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" fill="none" strokeWidth="10">
        <circle cx="60" cy="60" r="50" stroke="white" strokeOpacity="0.22" />
        {percent > 0 && (
          <circle
            cx="60"
            cy="60"
            r="50"
            stroke="var(--highlight)"
            strokeLinecap="round"
            strokeDasharray={GAUGE_LENGTH}
            strokeDashoffset={GAUGE_LENGTH * (1 - Math.min(percent, 100) / 100)}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold tabular-nums sm:text-xl">{percent}%</span>
        <span className="text-[11px] font-semibold sm:text-xs">{caption}</span>
      </div>
    </div>
  );
}

/** Tiến độ AI chấm Speaking/Writing (trang tự hỏi lại server tới khi chấm xong) */
function GradingCard({ grading, reviewPath }: { grading: GradingProgress; reviewPath: string }) {
  const { t } = useTranslation();
  const percent = grading.total ? (grading.done / grading.total) * 100 : 0;
  const running = grading.pending > 0;
  // Số câu được AI chấm mỗi ngày của học viên (SPRINT-71): giảm dần khi đang chấm nên hỏi lại cùng nhịp
  const canSeeQuota = useHasPermission(PERMISSION.AI_EXPLANATION_VIEW);
  const quota = useGetMyAiQuotasQuery(undefined, {
    skip: !canSeeQuota,
    refetchOnMountOrArgChange: true,
    pollingInterval: running ? GRADING_POLL_MS : 0,
    skipPollingIfUnfocused: true,
  }).data?.data.swGrading;
  const ownLimitReached = quota !== undefined && quota.remaining === 0;
  return (
    <section
      aria-live="polite"
      className="space-y-3.5 rounded-3xl bg-warning-soft p-5 text-on-warning-soft shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        {running ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <TriangleAlert className="size-5" />
        )}
        <h2 className="text-lg font-semibold text-foreground">
          {running ? t('AI đang chấm bài làm') : t('Còn câu chưa chấm được')}
        </h2>
        <span className="ml-auto rounded-full bg-card px-3 py-1 text-xs font-semibold tabular-nums">
          {t('Đã chấm {{done}}/{{total}} câu', { done: grading.done, total: grading.total })}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-card">
        <div
          className="h-full rounded-full bg-warning transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <ul className="space-y-1 text-sm">
        {grading.waitingUntil ? (
          <li className="flex items-start gap-2">
            <Hourglass className="mt-0.5 size-4 shrink-0" />
            {ownLimitReached
              ? `${t('Bạn đã dùng hết {{limit}} câu được AI chấm hôm nay, các câu còn lại sẽ được chấm tiếp sau', { limit: quota.limit })} `
              : `${t('AI tạm hết lượt hôm nay, các câu còn lại sẽ được chấm tiếp sau')} `}
            {formatTime(grading.waitingUntil)}.
          </li>
        ) : (
          running && (
            <li className="flex items-start gap-2">
              <CircleCheck className="mt-0.5 size-4 shrink-0" />
              {t('Trang tự cập nhật, bạn có thể rời trang và quay lại sau.')}
            </li>
          )
        )}
        {quota && !ownLimitReached && (
          <li className="flex items-start gap-2">
            <Bot className="mt-0.5 size-4 shrink-0" />
            {t('Hôm nay bạn còn {{remaining}}/{{limit}} câu Speaking/Writing được AI chấm.', {
              remaining: quota.remaining,
              limit: quota.limit,
            })}
          </li>
        )}
        {grading.failed > 0 && (
          <li className="flex flex-wrap items-center gap-2 font-semibold text-on-danger-soft">
            <TriangleAlert className="size-4 shrink-0" />
            {t('{{failed}} câu chấm lỗi.', { failed: grading.failed })}
            <ButtonLink
              to={reviewPath}
              variant="ghost"
              className="h-8 w-auto px-2 text-on-danger-soft"
            >
              {t('Xem và chấm lại')}
            </ButtonLink>
          </li>
        )}
      </ul>
    </section>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  total,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  total: number;
  tone: string;
}) {
  return (
    <div className={cn('flex items-center gap-3.5 rounded-3xl p-3.5 shadow-card sm:p-5', tone)}>
      <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-card sm:flex">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <dt className="text-sm font-semibold">{label}</dt>
        <dd className="text-sm tabular-nums">
          <span className="text-xl font-bold text-foreground">{value}</span>{' '}
          <span className="whitespace-nowrap">
            {total ? Math.round((value / total) * 100) : 0}%
          </span>
        </dd>
      </div>
    </div>
  );
}

function SkillScores({
  skills,
  scoring,
}: {
  skills: SkillScoreItem[];
  scoring: AttemptResult['scoring'];
}) {
  const { t } = useTranslation();
  const scaleMax = scoring === 'TOEIC_990' ? 495 : scoring === 'TOEIC_SW' ? 200 : null;
  return (
    <section className="surface-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-foreground">{t('Điểm theo kỹ năng')}</h2>
      <ul className="mt-4 space-y-4">
        {skills.map((skill) => {
          const open = skill.openCount > 0;
          const openDone = open && skill.openRaw !== null;
          const meta = SKILL_META[skill.skill];
          const Icon = meta.icon;
          // Có điểm quy đổi: thanh khớp với điểm đang hiện. Chưa có: tỉ lệ điểm thô / tỉ lệ câu đúng
          const rawPercent = open
            ? openDone && skill.openMax > 0
              ? ((skill.openRaw ?? 0) / skill.openMax) * 100
              : 0
            : skill.total
              ? (skill.correct / skill.total) * 100
              : 0;
          const percent =
            skill.scaled !== null && scaleMax !== null
              ? (skill.scaled / scaleMax) * 100
              : rawPercent;
          const detail = [
            skill.total > 0 &&
              t('{{correct}}/{{total}} câu đúng', { correct: skill.correct, total: skill.total }),
            openDone &&
              t('Điểm thô {{openRaw}}/{{openMax}}', {
                openRaw: skill.openRaw,
                openMax: skill.openMax,
              }),
          ].filter(Boolean);
          return (
            <li key={skill.skill} className={cn('rounded-2xl p-4', meta.soft, meta.ink)}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card">
                    <Icon className={cn('size-5', meta.iconColor)} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-foreground">{meta.label}</h3>
                    {detail.length > 0 && (
                      <p className="text-sm tabular-nums">{detail.join(' · ')}</p>
                    )}
                  </div>
                </div>
                <p
                  className={cn(
                    'text-right text-sm tabular-nums',
                    skill.scaled !== null && 'shrink-0 whitespace-nowrap',
                  )}
                >
                  {skill.scaled === null ? (
                    <span className="italic">
                      {t('Đang chờ AI chấm')}
                      {skill.openPending > 0 &&
                        ` ${t('{{openPending}} câu', { openPending: skill.openPending })}`}
                    </span>
                  ) : (
                    <>
                      <span className="text-2xl font-bold text-foreground">
                        {scaleMax !== null ? skill.scaled : `${Number(skill.scaled.toFixed(2))}%`}
                      </span>
                      {scaleMax !== null && ` / ${scaleMax}`}
                    </>
                  )}
                </p>
              </div>
              {(skill.total > 0 || openDone) && (
                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-card">
                  <div
                    className={cn('h-full rounded-full', meta.bar)}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

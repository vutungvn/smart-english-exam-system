import { PERMISSION, useHasPermission } from '@/features/auth/permissions';
import { useState } from 'react';
import { useSearchParams, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Bot,
  EyeOff,
  Scale,
  FileText,
  Loader2,
  Mic,
  MicOff,
  NotebookPen,
  RotateCw,
  Save,
  Sparkles,
  UserRoundSearch,
} from 'lucide-react';
import { z } from 'zod';
import { toApiError } from '@/api/errors';
import {
  useGetTeacherAssessmentQuery,
  useGradeTeacherAssessmentMutation,
  type QuestionAssessment,
  type TeacherReviewDetail,
} from '@/api/generated';
import { FieldError } from '@/components/form/FieldError';
import { FormAlert } from '@/components/form/FormAlert';
import { NativeSelect } from '@/components/form/NativeSelect';
import { MediaAudio } from '@/components/media/MediaAudio';
import { PageHeader } from '@/components/PageHeader';
import { QuestionMedia } from '@/components/QuestionMedia';
import { Button } from '@/components/ui/button';
import { countWords, formatDateTime } from '@/features/practice/practice-meta';
import { AssessmentPanel } from '@/features/practice/review/AssessmentPanel';
import { ErrorState, SuccessBanner } from '@/features/question-bank/components/ListStates';
import { textareaClass } from '@/features/question-bank/form/styles';
import { cn } from '@/lib/utils';
import { GRADING_PATH, questionLabel, REASON_META } from '../grading-meta';
import { useNextCalibration } from '../use-next-calibration';
import { t, useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

const FEEDBACK_MAX = 2000;
const card = 'surface-card p-5';

/**
 * Màn chấm một câu Speaking/Writing của giáo viên (SPRINT-91): đề, bài làm, bản AI, form chấm.
 * ?blind=1: chấm đối chiếu (SPRINT-90), ẩn điểm AI tới khi lưu rồi hiện độ lệch AI và giáo viên
 */
export function GradingDetailPage() {
  const { t } = useTranslation();
  const { answerId = '' } = useParams();
  const [params] = useSearchParams();
  const blindMode = params.get('blind') === '1';
  const { data, error, isLoading, refetch, isFetching } = useGetTeacherAssessmentQuery(
    blindMode ? { answerId, blind: 'true' } : { answerId },
    { refetchOnMountOrArgChange: true },
  );
  const [saved, setSaved] = useState(false);
  const next = useNextCalibration();

  if (isLoading) return <div className="h-96 animate-pulse rounded-3xl bg-card" aria-hidden />;
  if (error && !data) {
    return (
      <div className="surface-card">
        <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
      </div>
    );
  }
  if (!data) return null;
  const detail = data.data;
  const speaking = detail.question.type === 'SPOKEN_RESPONSE';

  return (
    <div className="space-y-6">
      <title>{t('Chấm lại bài – Smart English Exam')}</title>
      <PageHeader
        backTo={{ label: t('Chấm lại bài'), to: GRADING_PATH }}
        title={detail.examTitle}
        description={t('{{skill}} · {{studentCode}} · nộp {{submittedAt}}', {
          skill: questionLabel(detail.skill, detail.part, detail.questionNumber),
          studentCode: detail.studentCode,
          submittedAt: formatDateTime(detail.submittedAt),
        })}
      />

      {saved && (
        <SuccessBanner
          message={t('Đã lưu điểm. Điểm bài làm đã tính lại và học viên đã nhận thông báo.')}
          onClose={() => setSaved(false)}
        />
      )}

      {detail.blind && (
        <p className="flex items-start gap-2.5 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-on-warning-soft">
          <EyeOff className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-semibold">{t('Chấm đối chiếu:')}</span>{' '}
            {t(
              'điểm, nhận xét và lời nói AI nghe được đang ẩn để bạn chấm độc lập. Lưu xong sẽ hiện điểm AI để so, kết quả dùng đo độ lệch AI chấm.',
            )}
          </span>
        </p>
      )}

      {blindMode && !detail.blind && detail.blindReview && (
        <CalibrationResult
          detail={detail}
          loading={next.loading}
          message={next.message}
          onNext={() => void next.start({ skill: detail.skill as 'SPEAKING' | 'WRITING' })}
        />
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6">
          <section aria-label={t('Đề bài')} className={card}>
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <FileText className="size-5 text-primary" />
              {t('Đề bài')}
            </h2>
            {(detail.question.imageUrl || detail.question.groupImageUrl) && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {detail.question.groupImageUrl && (
                  <QuestionMedia kind="image" url={detail.question.groupImageUrl} />
                )}
                {detail.question.imageUrl && (
                  <QuestionMedia kind="image" url={detail.question.imageUrl} />
                )}
              </div>
            )}
            {detail.question.passage && (
              <p className="mt-4 rounded-2xl bg-surface-low px-4 py-3 text-sm leading-relaxed wrap-break-word whitespace-pre-line text-foreground">
                {detail.question.passage}
              </p>
            )}
            <p className="mt-4 leading-relaxed font-semibold wrap-break-word whitespace-pre-line text-foreground">
              {detail.question.content}
            </p>
            {detail.question.sampleAnswer && (
              <details className="group mt-4 rounded-2xl bg-accent/60 px-4 py-3 text-sm">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-foreground select-none [&::-webkit-details-marker]:hidden">
                  <Sparkles className="size-4 text-primary" />
                  {t('Bài mẫu')}
                  <span className="ml-auto text-xs font-medium text-primary group-open:hidden">
                    {t('Xem')}
                  </span>
                </summary>
                <p className="mt-2 leading-relaxed wrap-break-word whitespace-pre-line">
                  {detail.question.sampleAnswer}
                </p>
              </details>
            )}
          </section>

          <section aria-label={t('Bài làm của học viên')} className={card}>
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              {speaking ? (
                <Mic className="size-5 text-primary" />
              ) : (
                <NotebookPen className="size-5 text-primary" />
              )}
              {speaking ? t('Bài nói của học viên') : t('Bài viết của học viên')}
            </h2>
            <StudentAnswer detail={detail} />
          </section>

          {detail.reviewRequest && (
            <section
              aria-label={t('Yêu cầu của học viên')}
              className="flex items-start gap-3 rounded-3xl border border-skill-speaking/25 bg-skill-speaking-soft p-5 text-sm text-foreground"
            >
              <UserRoundSearch className="mt-0.5 size-5 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold">
                  {t('Học viên yêu cầu chấm lại lúc {{requestedAt}}', {
                    requestedAt: formatDateTime(detail.reviewRequest.requestedAt),
                  })}
                </p>
                <p className="mt-1 wrap-break-word">“{detail.reviewRequest.note}”</p>
              </div>
            </section>
          )}

          {!detail.blind && (
            <section aria-label={t('Bản AI chấm')} className={card}>
              <h2 className="flex items-center gap-2 font-bold text-foreground">
                <Bot className="size-5 text-brand" />
                {t('Bản AI chấm')}
              </h2>
              <AiCopy assessment={detail.aiAssessment} speaking={speaking} />
            </section>
          )}
        </div>

        <aside className={cn(card, 'lg:sticky lg:top-24')}>
          <div className="flex flex-wrap items-center gap-1.5">
            {detail.reasons.map((reason) => (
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
          </div>
          <h2 className="mt-2 font-bold text-foreground">
            {detail.teacherAssessment ? t('Sửa điểm giáo viên') : t('Giáo viên chấm')}
          </h2>
          {detail.teacherAssessment && (
            <p className="mt-0.5 text-xs text-subtle">
              {t('{{reviewerName}} chấm lúc {{gradedAt}}', {
                reviewerName: detail.reviewerName ?? t('Giáo viên'),
                gradedAt: formatDateTime(
                  detail.teacherAssessment.gradedAt ?? detail.teacherAssessment.updatedAt,
                ),
              })}
            </p>
          )}
          {/* Bản giáo viên đổi (vừa lưu, người khác sửa) thì dựng lại form với giá trị mới */}
          <GradeForm
            key={detail.teacherAssessment?.updatedAt ?? 'new'}
            detail={detail}
            reloading={isFetching}
            onReload={() => void refetch()}
            onSaved={() => setSaved(true)}
          />
        </aside>
      </div>
    </div>
  );
}

/** Sau khi lưu bản chấm đối chiếu: so điểm AI với điểm giáo viên, mở câu tiếp theo */
function CalibrationResult({
  detail,
  loading,
  message,
  onNext,
}: {
  detail: TeacherReviewDetail;
  loading: boolean;
  message?: string;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const ai = detail.aiScore;
  const teacher = detail.teacherScore;
  const diff = ai !== null && teacher !== null ? ai - teacher : null;
  return (
    <section
      aria-label={t('Kết quả chấm đối chiếu')}
      className="rounded-3xl border border-skill-speaking/25 bg-skill-speaking-soft p-5"
    >
      <h2 className="flex items-center gap-2 font-bold text-foreground">
        <Scale className="size-5 text-skill-speaking" />
        {t('Kết quả chấm đối chiếu')}
      </h2>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
        {[
          { label: t('AI chấm'), value: ai === null ? '—' : `${ai}/${detail.maxScore}` },
          { label: t('Bạn chấm'), value: teacher === null ? '—' : `${teacher}/${detail.maxScore}` },
          {
            label: t('Lệch (AI − bạn)'),
            value: diff === null ? '—' : diff === 0 ? t('Khớp') : `${diff > 0 ? '+' : ''}${diff}`,
          },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-2xl bg-card px-3 py-2 ring-1 ring-border">
            <dt className="text-xs text-subtle">{label}</dt>
            <dd className="text-lg font-bold text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="button" onClick={onNext} disabled={loading} className="h-11 rounded-xl px-4">
          {loading ? <Loader2 className="animate-spin" /> : <ArrowRight />}
          {t('Chấm câu tiếp theo')}
        </Button>
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
      </div>
    </section>
  );
}

function StudentAnswer({ detail }: { detail: TeacherReviewDetail }) {
  const { t } = useTranslation();
  const { answer } = detail;
  if (detail.question.type === 'WRITTEN_RESPONSE') {
    return (
      <>
        <p className="mt-1 text-xs text-subtle">
          {t('{{words}} từ', { words: countWords(answer.textAnswer) })}
        </p>
        <p className="mt-3 rounded-2xl bg-surface-low px-4 py-3 leading-relaxed wrap-break-word whitespace-pre-line text-foreground">
          {answer.textAnswer}
        </p>
      </>
    );
  }
  const transcript = detail.aiAssessment?.transcript;
  return (
    <div className="mt-3 space-y-3 text-sm">
      {answer.recordingUrl ? (
        <MediaAudio url={answer.recordingUrl} />
      ) : (
        <p className="flex items-start gap-2 rounded-2xl bg-surface-low px-4 py-3 text-muted-foreground">
          <MicOff className="mt-0.5 size-4 shrink-0" />
          {answer.recordingDeletedAt
            ? t(
                'Bản ghi âm đã tự xóa ngày {{value}} do hết thời hạn lưu; chấm theo lời nói AI nghe được bên dưới.',
                { value: new Date(answer.recordingDeletedAt).toLocaleDateString(currentLocale()) },
              )
            : t('Không có bản ghi âm.')}
        </p>
      )}
      {detail.question.responseSeconds !== null && (
        <p className="text-xs text-subtle">
          {t('Thời gian trả lời: {{responseSeconds}} giây', {
            responseSeconds: detail.question.responseSeconds,
          })}
        </p>
      )}
      {transcript && (
        <div>
          <h3 className="mb-1 font-semibold text-foreground">{t('AI nghe được')}</h3>
          <p className="rounded-2xl bg-surface-low px-4 py-3 leading-relaxed wrap-break-word whitespace-pre-line text-foreground italic">
            {transcript}
          </p>
        </div>
      )}
    </div>
  );
}

function AiCopy({
  assessment,
  speaking,
}: {
  assessment: QuestionAssessment | null;
  speaking: boolean;
}) {
  const { t } = useTranslation();
  if (!assessment)
    return <p className="mt-2 text-sm text-muted-foreground">{t('Chưa có bản AI.')}</p>;
  if (assessment.status === 'DONE') {
    return (
      <AssessmentPanel
        attemptId=""
        assessment={assessment}
        kind={speaking ? 'speaking' : 'writing'}
      />
    );
  }
  return (
    <p className="mt-2 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-on-danger-soft">
      {assessment.status === 'FAILED'
        ? t('AI chưa chấm được: {{errorMessage}}', {
            errorMessage: assessment.errorMessage ?? t('kết quả không hợp lệ'),
          })
        : t('AI đang chấm câu này.')}
    </p>
  );
}

/** Giá trị form: ô chọn trả chuỗi, "" là chưa chọn */
interface GradeValues {
  score: string;
  pronunciation: string;
  intonation: string;
  criteria: Record<string, string>;
  feedback: string;
}

function makeSchema(hasSubScores: boolean) {
  const required = z.string().min(1, 'Chọn điểm');
  return z.object({
    score: hasSubScores ? z.string() : required,
    pronunciation: hasSubScores ? required : z.string(),
    intonation: hasSubScores ? required : z.string(),
    criteria: z.record(z.string(), z.string()),
    feedback: z
      .string()
      .trim()
      .min(5, 'Nhận xét dài ít nhất 5 ký tự')
      .max(FEEDBACK_MAX, t('Nhận xét tối đa {{feedbackMax}} ký tự', { feedbackMax: FEEDBACK_MAX })),
  });
}

const toText = (value: number | null | undefined) => (value == null ? '' : String(value));
const range = (max: number) => Array.from({ length: max + 1 }, (_, index) => index);

/** Giá trị ban đầu: bản giáo viên nếu đã chấm, không thì bắt đầu từ bản AI */
function defaultsOf(detail: TeacherReviewDetail): GradeValues {
  const base = detail.teacherAssessment ?? detail.aiAssessment;
  const done = base?.status === 'DONE';
  const sub = (key: string) => toText(base?.subScores.find((item) => item.key === key)?.score);
  return {
    score: done ? toText(base.score) : '',
    pronunciation: done ? sub('pronunciation') : '',
    intonation: done ? sub('intonation') : '',
    criteria: Object.fromEntries(
      detail.criteriaOptions.map(({ key }) => [
        key,
        done ? toText(base.criteria.find((item) => item.key === key)?.score) : '',
      ]),
    ),
    feedback: detail.teacherAssessment?.feedback ?? '',
  };
}

function GradeForm({
  detail,
  reloading,
  onReload,
  onSaved,
}: {
  detail: TeacherReviewDetail;
  reloading: boolean;
  onReload: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const hasSubScores = detail.subScoreOptions.length > 0;
  const [grade, { isLoading }] = useGradeTeacherAssessmentMutation();
  const canGrade = useHasPermission(PERMISSION.GRADING_UPDATE);
  const [error, setError] = useState<{ message: string; conflict: boolean }>();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<GradeValues>({
    resolver: zodResolver(makeSchema(hasSubScores)),
    defaultValues: defaultsOf(detail),
  });

  const submit = handleSubmit(async (values) => {
    setError(undefined);
    const criteria = Object.fromEntries(
      Object.entries(values.criteria)
        .filter(([, value]) => value !== '')
        .map(([key, value]) => [key, Number(value)]),
    );
    try {
      await grade({
        answerId: detail.answerId,
        gradeAnswerDto: {
          ...(hasSubScores
            ? {
                subScores: {
                  pronunciation: Number(values.pronunciation),
                  intonation: Number(values.intonation),
                },
              }
            : { score: Number(values.score) }),
          criteria,
          feedback: values.feedback,
          updatedAt: detail.teacherAssessment?.updatedAt,
          blind: detail.blind,
        },
      }).unwrap();
      onSaved();
    } catch (cause) {
      const apiError = toApiError(cause);
      setError({ message: apiError.message, conflict: apiError.code === 'VERSION_CONFLICT' });
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-4 space-y-4" noValidate>
      {error && (
        <FormAlert message={error.message}>
          {error.conflict && (
            <button
              type="button"
              onClick={onReload}
              disabled={reloading}
              className="inline-flex items-center gap-1 underline"
            >
              <RotateCw className="size-3" />
              {t('Tải lại điểm mới')}
            </button>
          )}
        </FormAlert>
      )}

      {hasSubScores ? (
        <div className="grid grid-cols-2 gap-3">
          {detail.subScoreOptions.map((option) => {
            const name = option.key as 'pronunciation' | 'intonation';
            return (
              <div key={option.key} className="flex flex-col gap-1.5">
                <label htmlFor={`sub-${name}`} className="text-xs font-semibold text-foreground">
                  {t(option.label)} (0–{option.max}) <span className="text-destructive">*</span>
                </label>
                <NativeSelect id={`sub-${name}`} {...register(name)}>
                  <option value="">{t('Chọn')}</option>
                  {range(option.max).map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </NativeSelect>
                <FieldError message={errors[name]?.message} />
              </div>
            );
          })}
          <p className="col-span-2 text-xs text-subtle">
            {t('Điểm câu = tổng 2 điểm con (tối đa {{maxScore}})', { maxScore: detail.maxScore })}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="grade-score" className="text-xs font-semibold text-foreground">
            {t('Điểm câu (0–{{maxScore}})', { maxScore: detail.maxScore })}{' '}
            <span className="text-destructive">*</span>
          </label>
          <NativeSelect id="grade-score" {...register('score')}>
            <option value="">{t('Chọn điểm')}</option>
            {range(detail.maxScore).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </NativeSelect>
          <FieldError message={errors.score?.message} />
        </div>
      )}

      <fieldset>
        <legend className="text-xs font-semibold text-foreground">
          {t('Tiêu chí (0–5, không bắt buộc)')}
        </legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {detail.criteriaOptions.map((option) => (
            <label key={option.key} className="flex flex-col gap-1 text-xs text-muted-foreground">
              {t(option.label)}
              <NativeSelect {...register(`criteria.${option.key}`)}>
                <option value="">—</option>
                {range(5).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="grade-feedback" className="text-xs font-semibold text-foreground">
          {t('Nhận xét cho học viên')} <span className="text-destructive">*</span>
        </label>
        <textarea
          id="grade-feedback"
          {...register('feedback')}
          maxLength={FEEDBACK_MAX}
          placeholder={t('Nêu điểm làm tốt, lỗi chính và cách cải thiện.')}
          aria-invalid={!!errors.feedback}
          className={textareaClass}
        />
        <FieldError message={errors.feedback?.message} />
      </div>

      <Button
        type="submit"
        disabled={isLoading || !canGrade}
        className="h-11 w-full rounded-xl font-semibold"
      >
        {isLoading ? <Loader2 className="animate-spin" /> : <Save />}
        {!canGrade
          ? t('Bạn không có quyền chấm bài')
          : detail.teacherAssessment
            ? t('Lưu điểm mới')
            : t('Lưu điểm')}
      </Button>
      <p className="text-xs text-subtle">
        {t(
          'Điểm giáo viên thay cho điểm AI; bản AI vẫn giữ để đối chiếu. Học viên nhận thông báo khi lưu.',
        )}
      </p>
    </form>
  );
}

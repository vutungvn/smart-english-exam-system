import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import {
  CircleCheck,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  GraduationCap,
  LayoutGrid,
  Loader2,
  LogOut,
  Send,
  Timer,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useCancelAttemptMutation,
  useGetAttemptQuery,
  useSubmitAttemptMutation,
  type AttemptDetail,
} from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { ButtonLink } from '@/components/ButtonLink';
import { preloadAudio } from '@/components/media/audio-cache';
import { FormAlert } from '@/components/form/FormAlert';
import { LanguageMenu } from '@/components/LanguageMenu';
import { ThemeMenu } from '@/components/theme/ThemeMenu';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/features/question-bank/components/ListStates';
import { cn } from '@/lib/utils';
import { allQuestions, progressOf } from '../attempt/attempt-progress';
import { BlockView } from '../attempt/BlockView';
import { SinglePlayContext } from '../attempt/single-play';
import { NavigatorLegend, QuestionNavigator } from '../attempt/QuestionNavigator';
import { clearAnswerQueue, useAnswerSync, type SyncStatus } from '../attempt/use-answer-sync';
import { clearAudioPlays, useAudioPlays } from '../attempt/use-audio-plays';
import { useCountdown } from '../attempt/use-countdown';
import { SpeakingSection } from '../speaking/SpeakingSection';
import { useRecordingUploads } from '../speaking/use-recording-uploads';
import { WritingStepBar } from '../writing/WritingStepBar';
import { useWritingSteps } from '../writing/use-writing-steps';
import { clearPosition, writingSteps } from '../writing/writing-steps';
import {
  attemptResultPath,
  attemptScope,
  examHomePath,
  formatClock,
  PRACTICE_PATH,
} from '../practice-meta';
import { useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

/** Dưới 5 phút: đồng hồ chuyển đỏ */
const WARNING_SECONDS = 5 * 60;
/** Mở Part được vài giây (audio của Part đó đã tải xong phần lớn) mới tải trước Part kế tiếp */
const PRELOAD_DELAY_MS = 5000;
/** Chờ trước khi gửi lại câu trả lời chưa lưu được lúc nộp bài */
const SUBMIT_RETRY_MS = 2000;

export function AttemptPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  // Luôn tải bản mới nhất khi vào màn: thời gian còn lại, câu đã trả lời ở tab khác
  const { data, error, isFetching, startedTimeStamp, fulfilledTimeStamp, refetch } =
    useGetAttemptQuery(id, { refetchOnMountOrArgChange: true });
  // Chỉ dựng màn làm bài từ dữ liệu tải sau lúc vào màn. Cache còn bản cũ (vào lại trong vòng 60
  // giây sau khi thoát) thì thiếu các câu vừa lưu, vì lưu câu trả lời không làm mới getAttempt
  // (enhance.ts), còn useAnswerSync chỉ đọc câu trả lời của server một lần lúc dựng màn
  const [mountedAt] = useState(() => Date.now());
  const fresh = fulfilledTimeStamp !== undefined && fulfilledTimeStamp >= mountedAt;
  // Lỗi của lần tải sau lúc vào màn (lỗi cũ còn trong cache thì bỏ qua, chờ lần tải mới)
  const failed =
    !fresh &&
    !!error &&
    !isFetching &&
    startedTimeStamp !== undefined &&
    startedTimeStamp >= mountedAt;

  if (!fresh && !failed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin" />
        {t('Đang tải bài làm…')}
      </div>
    );
  }
  if (failed) {
    const apiError = toApiError(error);
    return (
      <div className="mx-auto mt-16 max-w-lg surface-card">
        {apiError.code === 'ATTEMPT_NOT_FOUND' ? (
          <div className="p-8 text-center">
            <p className="text-lg font-bold text-foreground">{t('Không tìm thấy bài làm')}</p>
            <ButtonLink to={PRACTICE_PATH} className="mt-5 h-11 w-auto px-5">
              {t('Về danh sách đề')}
            </ButtonLink>
          </div>
        ) : (
          <ErrorState message={apiError.message} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }
  if (!data) return null;
  const attempt = data.data;
  // Bài đã nộp (hoặc đã hủy) thì không làm tiếp được
  if (attempt.status === 'CANCELLED') return <Navigate to={examHomePath(attempt.exam)} replace />;
  if (attempt.status !== 'IN_PROGRESS')
    return <Navigate to={attemptResultPath(attempt.id)} replace />;
  return <AttemptWorkspace key={attempt.id} attempt={attempt} />;
}

function AttemptWorkspace({ attempt }: { attempt: AttemptDetail }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const sections = attempt.paper.sections;
  const [deadline, setDeadline] = useState<number | null>(() =>
    attempt.remainingSeconds === null ? null : Date.now() + attempt.remainingSeconds * 1000,
  );
  const remaining = useCountdown(deadline);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [activeId, setActiveId] = useState<string>();
  const [scrollTick, setScrollTick] = useState(0);
  const [dialog, setDialog] = useState<'submit' | 'cancel' | 'nav' | 'next' | null>(null);
  const [actionError, setActionError] = useState<string>();
  const [submitAttempt, { isLoading: submitting }] = useSubmitAttemptMutation();
  const [cancelAttempt, { isLoading: cancelling }] = useCancelAttemptMutation();
  const submitStarted = useRef(false);
  // onClosed của hook cần gọi submit, còn submit cần flush của hook: nối qua ref
  const submitRef = useRef<() => Promise<void>>(() => Promise.resolve());

  const onRemaining = (seconds: number | null) => {
    if (seconds !== null) setDeadline(Date.now() + seconds * 1000);
  };
  // Server báo hết giờ hoặc bài đã đóng: nộp (nếu chưa) rồi sang trang kết quả
  const onClosed = () => void submitRef.current();
  const { answers, status, change, flush } = useAnswerSync({
    attemptId: attempt.id,
    serverAnswers: attempt.answers,
    onRemaining,
    onClosed,
  });
  // Bài nói Speaking: hàng đợi tải lên riêng (giữ trong IndexedDB tới khi tải xong)
  const recordings = useRecordingUploads({
    attemptId: attempt.id,
    serverAnswers: attempt.answers,
    onRemaining,
    onClosed,
  });
  // Đề full test: mỗi audio Listening chỉ nghe 1 lần; đang phát thì khóa chuyển Part
  const singlePlay = useAudioPlays({
    attemptId: attempt.id,
    enabled: attempt.singlePlayAudio,
    serverPlays: attempt.audioPlays,
    halted: submitting || remaining === 0,
  });
  const listening = (singlePlay?.playingId ?? null) !== null;
  // Đã thử micro trong lần mở bài này; đang chạy phần Speaking thì khóa chuyển Part, nộp bài
  const [micReady, setMicReady] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const onSpeakingChange = useCallback((running: boolean) => setSpeaking(running), []);

  // Làm cả đề Writing có đếm giờ: chạy theo từng bước như thi thật (Part 1 8 phút, mỗi email 10 phút,
  // bài luận 30 phút), hết giờ tự sang bước sau, không quay lại. Luyện theo Part thì làm tự do
  const [steps] = useState(() =>
    attempt.mode === 'FULL' && attempt.remainingSeconds !== null
      ? (writingSteps(sections) ?? [])
      : [],
  );
  // Lúc bắt đầu bài theo đồng hồ máy này (bù lệch giờ với server)
  const [startedAtLocal] = useState(
    () =>
      Date.now() - (new Date(attempt.serverTime).getTime() - new Date(attempt.startedAt).getTime()),
  );
  const writing = useWritingSteps({
    attemptId: attempt.id,
    steps,
    startedAt: startedAtLocal,
    onFinish: () => void submitRef.current(),
  });
  const timedWriting = writing.step !== null;
  const stepIds = new Set(writing.step?.examQuestionIds ?? []);

  const submit = async () => {
    if (submitStarted.current) return;
    submitStarted.current = true;
    setActionError(undefined);
    // Gửi nốt câu trả lời, bài nói còn trong hàng đợi trước khi nộp. Máy chủ trục trặc thoáng qua thì
    // chờ rồi gửi lại một lần; vẫn không được thì nộp phần đã lưu
    const flushAll = async () =>
      (await Promise.all([flush(), recordings.flush()])).every((sent) => sent);
    if (!(await flushAll()) && navigator.onLine) {
      await new Promise((resolve) => setTimeout(resolve, SUBMIT_RETRY_MS));
      await flushAll();
    }
    try {
      await submitAttempt(attempt.id).unwrap();
    } catch (cause) {
      const apiError = toApiError(cause);
      // Bài đã được nộp ở nơi khác (job tự nộp, tab khác): vẫn sang trang kết quả
      if (apiError.code !== 'ATTEMPT_NOT_IN_PROGRESS') {
        submitStarted.current = false;
        setActionError(apiError.message);
        return;
      }
    }
    clearAnswerQueue(attempt.id);
    clearPosition(attempt.id);
    clearAudioPlays(attempt.id);
    void navigate(attemptResultPath(attempt.id), { replace: true });
  };

  useEffect(() => {
    submitRef.current = submit;
  });

  // Hết giờ: tự nộp
  useEffect(() => {
    if (remaining === 0) void submitRef.current();
  }, [remaining]);

  const currentIndex = writing.step ? writing.step.sectionIndex : sectionIndex;

  // Tải trước audio của Part kế tiếp sau khi Part hiện tại đã tải xong phần lớn (chờ vài giây)
  useEffect(() => {
    const next = sections[currentIndex + 1];
    if (!next) return;
    const timer = window.setTimeout(() => {
      for (const block of next.blocks) {
        if (block.group?.audioUrl) preloadAudio(block.group.audioUrl);
        for (const question of block.questions) {
          if (question.audioUrl) preloadAudio(question.audioUrl);
        }
      }
    }, PRELOAD_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [sections, currentIndex]);

  // Bấm số câu ở bảng câu hỏi: sang đúng Part rồi cuộn tới câu đó
  useEffect(() => {
    if (!activeId) return;
    document
      .getElementById(`q-${activeId}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [activeId, scrollTick]);

  const jump = (index: number, examQuestionId: string) => {
    if (speaking) return;
    // Đang nghe: chỉ chuyển câu trong cùng Part
    if (listening && index !== currentIndex) return;
    // Writing theo bước: chỉ chuyển trong các câu của bước đang làm
    if (timedWriting && !stepIds.has(examQuestionId)) return;
    setSectionIndex(index);
    setActiveId(examQuestionId);
    setScrollTick((n) => n + 1);
    setDialog(null);
  };
  const goSection = (index: number) => {
    if (speaking || listening || timedWriting) return;
    setSectionIndex(index);
    setActiveId(undefined);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exit = async () => {
    await flush();
    void navigate(examHomePath(attempt.exam));
  };

  const cancel = async () => {
    try {
      await cancelAttempt(attempt.id).unwrap();
      clearAnswerQueue(attempt.id);
      clearPosition(attempt.id);
      clearAudioPlays(attempt.id);
      void navigate(examHomePath(attempt.exam), { replace: true });
    } catch (cause) {
      setActionError(toApiError(cause).message);
      setDialog(null);
    }
  };

  const section = sections[currentIndex];
  const progress = progressOf(sections, answers, recordings.recorded);
  const lastSection = currentIndex === sections.length - 1;
  // Writing theo bước: chỉ hiện các câu của bước đang làm
  const blocks = timedWriting
    ? section.blocks
        .map((block) => ({
          ...block,
          questions: block.questions.filter((q) => stepIds.has(q.examQuestionId)),
        }))
        .filter((block) => block.questions.length > 0)
    : section.blocks;
  const lastStep = writing.index === writing.total - 1;
  const timed = remaining !== null;
  const warning = timed && remaining <= WARNING_SECONDS;

  return (
    <div className="min-h-dvh bg-background">
      <title>{t('{{title}} – Làm bài', { title: attempt.exam.title })}</title>

      {/* Thanh trên: tên đề, đồng hồ, trạng thái lưu, nộp bài */}
      <header className="sticky top-0 z-30 bg-card shadow-card">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center gap-3 px-4 lg:px-8">
          <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white sm:flex">
            <GraduationCap className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-foreground sm:text-lg">
              {attempt.exam.title}
            </p>
            <p className="truncate text-xs text-muted-foreground">{attemptScope(attempt)}</p>
          </div>

          <div
            role="timer"
            aria-label={t('Thời gian còn lại')}
            className={cn(
              'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 font-semibold tabular-nums sm:h-11 sm:px-4',
              !timed && 'bg-surface-low text-sm text-muted-foreground',
              timed && !warning && 'bg-accent text-brand-deep',
              warning && 'animate-pulse bg-danger-soft text-destructive',
            )}
          >
            <Timer className="size-4" />
            {timed ? formatClock(remaining) : t('Không giới hạn')}
          </div>

          <SaveIndicator
            status={status}
            className="hidden h-11 rounded-full bg-surface-low px-3.5 lg:flex"
          />
          <LanguageMenu className="hidden sm:flex lg:bg-transparent lg:shadow-none" />
          <ThemeMenu className="hidden sm:flex lg:bg-transparent lg:shadow-none" />
          <Button
            type="button"
            variant="ghost"
            onClick={() => void exit()}
            disabled={speaking}
            className="hidden h-11 rounded-xl px-4 font-semibold text-muted-foreground sm:inline-flex"
          >
            <LogOut />
            {t('Thoát')}
          </Button>
          <Button
            type="button"
            onClick={() => setDialog('submit')}
            disabled={submitting || speaking}
            className="h-11 shrink-0 rounded-xl px-4 font-semibold sm:px-5"
          >
            {submitting ? <Loader2 className="animate-spin" /> : <Send className="max-sm:hidden" />}
            {t('Nộp bài')}
          </Button>
        </div>

        {/* Các Part */}
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-2 border-t border-border/60 px-4 py-2.5 lg:px-8">
          <div className="-mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:w-full lg:px-0">
            {sections.map((item, index) => {
              const count = allQuestions([item]).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goSection(index)}
                  disabled={(speaking || listening || timedWriting) && index !== currentIndex}
                  aria-current={index === currentIndex}
                  className={cn(
                    'h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                    index === currentIndex
                      ? 'bg-primary text-white'
                      : 'bg-surface-low text-muted-foreground hover:bg-accent',
                  )}
                >
                  {item.skill.charAt(0) + item.skill.slice(1).toLowerCase()} · Part {item.part} (
                  {count})
                </button>
              );
            })}
          </div>
          <SaveIndicator status={status} className="flex pt-1.5 lg:hidden" />
        </div>
      </header>

      {/* pb-24 trên màn hẹp: chừa chỗ cho nút "Bảng câu hỏi" nổi ở góc dưới */}
      <main className="mx-auto grid grid-cols-1 max-w-[1360px] items-start gap-6 px-4 pt-4 pb-24 lg:grid-cols-[minmax(0,1fr)_280px] lg:px-8 lg:py-7">
        <div className="min-w-0 space-y-5">
          {actionError && (
            <FormAlert message={actionError} onClose={() => setActionError(undefined)} />
          )}
          {warning && (
            <p className="flex items-center gap-2 rounded-2xl border border-destructive/20 bg-danger-soft px-4 py-3 text-sm font-semibold text-destructive">
              <TriangleAlert className="size-4 shrink-0" />
              {t('Còn dưới 5 phút. Hết giờ hệ thống tự nộp bài.')}
            </p>
          )}

          <h1 className="text-xl font-bold text-foreground">
            Part {section.part} · {section.name}
          </h1>
          {writing.step && (
            <WritingStepBar
              step={writing.step}
              index={writing.index}
              total={writing.total}
              remaining={writing.remaining}
              onNext={() => setDialog(lastStep ? 'submit' : 'next')}
            />
          )}
          {recordings.error && (
            <FormAlert message={recordings.error} onClose={recordings.clearError} />
          )}
          {section.skill === 'SPEAKING' ? (
            <SpeakingSection
              key={section.id}
              section={section}
              recorded={recordings.recorded}
              micReady={micReady}
              onMicReady={() => setMicReady(true)}
              onRecorded={(examQuestionId, blob) => void recordings.enqueue(examQuestionId, blob)}
              onRunningChange={onSpeakingChange}
            />
          ) : (
            <SinglePlayContext value={singlePlay}>
              {blocks.map((block, index) => (
                <BlockView
                  key={block.group?.id ?? block.questions[0]?.examQuestionId ?? index}
                  block={block}
                  skill={section.skill}
                  part={section.part}
                  answers={answers}
                  activeId={activeId}
                  onChange={change}
                />
              ))}
            </SinglePlayContext>
          )}

          {timedWriting ? (
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                onClick={() => setDialog(lastStep ? 'submit' : 'next')}
                className="h-11 rounded-xl px-4 font-semibold"
              >
                {lastStep ? <Send /> : <ChevronRight />}
                {lastStep ? t('Nộp bài') : t('Sang phần tiếp')}
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={sectionIndex === 0 || speaking || listening}
                onClick={() => goSection(sectionIndex - 1)}
                className="h-11 rounded-xl border-transparent bg-card px-5 font-semibold shadow-card max-sm:flex-1"
              >
                <ChevronLeft />
                {t('Part trước')}
              </Button>
              {lastSection ? (
                <Button
                  type="button"
                  onClick={() => setDialog('submit')}
                  disabled={speaking}
                  className="h-11 rounded-xl px-4 font-semibold"
                >
                  <Send />
                  {t('Nộp bài')}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={speaking || listening}
                  onClick={() => goSection(sectionIndex + 1)}
                  className="h-11 rounded-xl border-transparent bg-card px-5 font-semibold text-brand-deep shadow-card max-sm:flex-1"
                >
                  {t('Part tiếp')}
                  <ChevronRight />
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Bảng câu hỏi: cột phải trên màn rộng, hộp thoại trên màn hẹp */}
        <aside className="surface-card sticky top-36 hidden max-h-[calc(100dvh-10rem)] flex-col gap-4 p-5 lg:flex">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{t('Bảng câu hỏi')}</h2>
            <ProgressLine progress={progress} />
          </div>
          <QuestionNavigator
            className="min-h-0 flex-1 overflow-y-auto border-t border-border/60 pt-3"
            sections={sections}
            currentIndex={currentIndex}
            answers={answers}
            recorded={recordings.recorded}
            activeId={activeId}
            onJump={jump}
          />
          <NavigatorLegend />
          <CancelButton onClick={() => setDialog('cancel')} />
        </aside>
      </main>

      <button
        type="button"
        onClick={() => setDialog('nav')}
        className="fixed right-4 bottom-4 z-20 inline-flex h-12 items-center gap-2 rounded-full bg-navy px-4 text-sm font-semibold text-white tabular-nums shadow-lg shadow-navy/30 lg:hidden"
      >
        <LayoutGrid className="size-4 text-highlight" />
        {t('Bảng câu hỏi · {{answered}}/{{total}}', {
          answered: progress.answered,
          total: progress.total,
        })}
      </button>

      {(status.state === 'offline' || recordings.offline) && (
        <div
          role="status"
          className="fixed bottom-20 left-4 z-20 flex max-w-xs items-start gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-on-warning-soft shadow-lg lg:bottom-4"
        >
          <CloudOff className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">{t('Mất kết nối tạm thời')}</p>
            <p className="text-xs">
              {t(
                '{{pending}} câu trả lời, bài nói đang chờ, có mạng lại sẽ tự đồng bộ. Cứ làm tiếp bình thường.',
                { pending: status.pending + recordings.pending },
              )}
            </p>
          </div>
        </div>
      )}

      <AppDialog
        open={dialog === 'nav'}
        onOpenChange={(open) => !open && setDialog(null)}
        sheet
        title={t('Bảng câu hỏi')}
        description={t('Bấm vào số câu để chuyển tới câu đó.')}
        footer={
          <div className="w-full space-y-2 border-t border-border/60 pt-3">
            <NavigatorLegend />
            <CancelButton onClick={() => setDialog('cancel')} />
          </div>
        }
      >
        <ProgressLine progress={progress} />
        <div className="mt-4">
          <QuestionNavigator
            className="max-h-[45dvh] overflow-y-auto"
            currentIndex={currentIndex}
            sections={sections}
            answers={answers}
            recorded={recordings.recorded}
            activeId={activeId}
            onJump={jump}
          />
        </div>
      </AppDialog>

      <AppDialog
        open={dialog === 'submit'}
        onOpenChange={(open) => !open && setDialog(null)}
        busy={submitting}
        title={t('Nộp bài?')}
        description={t('Sau khi nộp bạn không sửa được câu trả lời nữa.')}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setDialog(null)}
              className="h-11 rounded-xl px-4"
            >
              {t('Làm tiếp')}
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void submit()}
              className="h-11 rounded-xl px-5 font-semibold"
            >
              {submitting ? <Loader2 className="animate-spin" /> : <Send />}
              {submitting ? t('Đang nộp…') : t('Nộp bài')}
            </Button>
          </>
        }
      >
        <dl className="grid grid-cols-3 gap-2">
          <Tile label={t('Đã làm')} value={`${progress.answered}/${progress.total}`} />
          <Tile label={t('Bỏ trống')} value={progress.blank} warn={progress.blank > 0} />
          <Tile label={t('Đánh dấu')} value={progress.flagged} warn={progress.flagged > 0} />
        </dl>
        <div className="mt-3 space-y-1 text-sm text-muted-foreground">
          {timed && <p>{t('Còn {{remaining}} làm bài.', { remaining: formatClock(remaining) })}</p>}
          {recordings.pending > 0 && (
            <p className="text-on-warning-soft">
              {t('Còn {{pending}} bài nói chưa tải lên, hệ thống sẽ gửi trước khi nộp.', {
                pending: recordings.pending,
              })}
            </p>
          )}
          {status.pending > 0 && (
            <p className="text-on-warning-soft">
              {t('Còn {{pending}} câu chưa đồng bộ, hệ thống sẽ gửi trước khi nộp.', {
                pending: status.pending,
              })}
            </p>
          )}
        </div>
      </AppDialog>

      <AppDialog
        open={dialog === 'next'}
        onOpenChange={(open) => !open && setDialog(null)}
        title={t('Sang phần tiếp?')}
        description={t('Như thi thật, bạn sẽ không quay lại sửa các câu của phần này được nữa.')}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialog(null)}
              className="h-11 rounded-xl px-4"
            >
              {t('Ở lại')}
            </Button>
            <Button
              type="button"
              onClick={() => {
                writing.next();
                setActiveId(undefined);
                setDialog(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="h-11 rounded-xl px-5 font-semibold"
            >
              <ChevronRight />
              {t('Sang phần tiếp')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          {t(
            'Phần này còn {{remaining}}. Thời gian còn lại của phần này không được cộng sang phần sau.',
            { remaining: formatClock(writing.remaining) },
          )}
        </p>
      </AppDialog>

      <AppDialog
        open={dialog === 'cancel'}
        onOpenChange={(open) => !open && setDialog(null)}
        busy={cancelling}
        title={t('Hủy bài làm?')}
        description={t(
          'Bài bị hủy không được chấm và không tính vào số lượt. Bạn có thể làm lại từ đầu.',
        )}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={cancelling}
              onClick={() => setDialog(null)}
              className="h-11 rounded-xl px-4"
            >
              {t('Làm tiếp')}
            </Button>
            <Button
              type="button"
              disabled={cancelling}
              onClick={() => void cancel()}
              className="h-11 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
            >
              <Trash2 />
              {cancelling ? t('Đang hủy…') : t('Hủy bài')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          {t('Bạn đã làm {{answered}}/{{total}} câu.', {
            answered: progress.answered,
            total: progress.total,
          })}
        </p>
      </AppDialog>
    </div>
  );
}

function SaveIndicator({ status, className }: { status: SyncStatus; className?: string }) {
  const { t } = useTranslation();
  const base = cn('items-center gap-1.5 text-xs font-semibold whitespace-nowrap', className);
  // className chứa lớp hiển thị (hidden lg:flex / flex lg:hidden): không tự thêm "flex" ở đây
  if (status.state === 'saving' || (status.pending > 0 && status.state !== 'offline')) {
    return (
      <span className={cn(base, 'text-muted-foreground')}>
        <Loader2 className="size-4 animate-spin" />
        {t('Đang lưu…')}
      </span>
    );
  }
  if (status.state === 'offline') {
    return (
      <span className={cn(base, 'text-on-warning-soft')}>
        <CloudOff className="size-4" />
        {t('Chờ đồng bộ {{pending}} câu', { pending: status.pending })}
      </span>
    );
  }
  if (status.state === 'error') {
    return (
      <span className={cn(base, 'text-destructive')} title={status.message}>
        <TriangleAlert className="size-4" />
        {t('Lỗi lưu')}
      </span>
    );
  }
  if (status.savedAt) {
    return (
      <span className={cn(base, 'text-success')}>
        <CircleCheck className="size-4" />
        {t('Đã lưu · {{savedAt}}', {
          savedAt: status.savedAt.toLocaleTimeString(currentLocale(), {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        })}
      </span>
    );
  }
  return (
    <span className={cn(base, 'text-subtle')}>
      <CircleCheck className="size-4" />
      {t('Tự lưu khi trả lời')}
    </span>
  );
}

function ProgressLine({ progress }: { progress: ReturnType<typeof progressOf> }) {
  const { t } = useTranslation();
  return (
    <p className="mt-1 text-sm text-muted-foreground tabular-nums">
      {t('Đã làm {{answered}}/{{total}} · Đánh dấu {{flagged}}', {
        answered: progress.answered,
        total: progress.total,
        flagged: progress.flagged,
      })}
    </p>
  );
}

function CancelButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-on-danger-soft transition-colors hover:bg-danger-soft"
    >
      <Trash2 className="size-4" />
      {t('Hủy bài làm')}
    </button>
  );
}

function Tile({ label, value, warn }: { label: string; value: string | number; warn?: boolean }) {
  return (
    <div
      className={cn('rounded-2xl px-3 py-2 text-center', warn ? 'bg-warning-soft' : 'bg-accent')}
    >
      <dt className="text-xs text-subtle">{label}</dt>
      <dd className={cn('text-lg font-bold', warn ? 'text-on-warning-soft' : 'text-brand-deep')}>
        {value}
      </dd>
    </div>
  );
}

import { ChartNoAxesColumn, Info, RefreshCw } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useGetAbilityStatsQuery, type AbilityStats } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { MyPracticeSetsCard } from '@/features/ai-practice/components/MyPracticeSetsCard';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { PRACTICE_PATH } from '@/features/practice/practice-meta';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { analyzeAction, dataProgress, displayStats, hasNoData } from '../analysis-meta';
import { AnalysisSummaryCard } from '../components/AnalysisSummaryCard';
import { AnalyzeBar } from '../components/AnalyzeBar';
import { OpenDetailsCard } from '../components/OpenDetailsCard';
import { SkillRadarCard } from '../components/SkillRadarCard';
import { NotesCard, StrengthsCard } from '../components/StrengthsNotes';
import { WeaknessList } from '../components/WeaknessList';
import { useLatestAnalysis } from '../use-latest-analysis';
import { t, useTranslation } from '@/i18n';

const CARD = 'surface-card';

/**
 * `/app/ai-analysis`: radar 4 kỹ năng, nhận xét AI, điểm yếu kèm "Luyện ngay", điểm mạnh, lưu ý,
 * chi tiết Speaking/Writing. Đã có lần phân tích thì mọi con số lấy từ số liệu chụp lúc đó (khớp với
 * lời nhận xét); chưa có thì dùng số liệu hiện tại
 */
export function AiAnalysisPage() {
  const { t } = useTranslation();
  const can = useCan();
  const canCreate = can(PERMISSION.AI_ANALYSIS_CREATE);
  // Số liệu hiện tại thuộc quyền xem kết quả; thiếu quyền thì chỉ dùng số liệu đã chụp
  const canResult = can(PERMISSION.RESULT_VIEW);
  const canPracticeSets = can(PERMISSION.AI_PRACTICE_VIEW);
  const latestQuery = useLatestAnalysis();
  const currentQuery = useGetAbilityStatsQuery(undefined, {
    skip: !canResult,
    refetchOnMountOrArgChange: true,
  });

  const { latest } = latestQuery;
  const analysis = latest?.analysis ?? null;
  const current = currentQuery.data?.data;
  const stats = displayStats(analysis, current);
  const action = analyzeAction({ canCreate, latest, enoughData: current?.enoughData });
  const retry = () => {
    void latestQuery.refetch();
    if (canResult) void currentQuery.refetch();
  };

  const header = (
    <PageHeader
      title={t('Phân tích năng lực')}
      description={t(
        'Từ các bài đã nộp trong 90 ngày gần nhất: hệ thống tính điểm yếu, điểm mạnh, AI giải thích và gợi ý việc nên làm.',
      )}
      actions={latest && <AnalyzeBar action={action} quota={latest.quota} />}
    />
  );

  let body;
  if (latestQuery.isLoading || (canResult && currentQuery.isLoading)) {
    body = <PageSkeleton />;
  } else if (latestQuery.error && !latest) {
    body = (
      <div className={CARD}>
        <ErrorState message={toApiError(latestQuery.error).message} onRetry={retry} />
      </div>
    );
  } else if (!stats || (!analysis && hasNoData(stats))) {
    body = (
      <div className={CARD}>
        <EmptyState
          icon={ChartNoAxesColumn}
          title={t('Chưa có dữ liệu để phân tích')}
          description={t(
            'Làm và nộp bài (cả đề hoặc luyện từng Part), hệ thống sẽ tính năng lực của bạn ở đây.',
          )}
        >
          <ButtonLink to={PRACTICE_PATH} className="h-11 w-auto px-5">
            {t('Luyện đề ngay')}
          </ButtonLink>
        </EmptyState>
      </div>
    );
  } else {
    const content = analysis?.content ?? null;
    body = (
      <div className="space-y-6">
        {action.kind === 'NOT_ENOUGH_DATA' && current && <NotEnoughData stats={current} />}
        {analysis?.status === 'DONE' && latest?.statsChanged && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-2xl border border-primary/20 bg-accent/60 px-4 py-3 text-sm text-brand"
          >
            <RefreshCw className="mt-0.5 size-4 shrink-0" />
            {t(
              'Bạn đã làm thêm bài sau lần phân tích này. Số liệu bên dưới là của lần phân tích đó{{value}}',
              { value: canCreate ? t(', bấm "Phân tích lại" để cập nhật.') : '.' },
            )}
          </p>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <AnalysisSummaryCard
            analysis={analysis}
            emptyHint={emptyHint(action.kind === 'NOT_ENOUGH_DATA', canCreate)}
          />
          <SkillRadarCard skills={stats.skills} />
        </div>
        <NotesCard notes={content?.notes ?? []} />
        <WeaknessList items={stats.weaknesses} notes={content?.weaknesses} />
        {canPracticeSets && <MyPracticeSetsCard />}
        <StrengthsCard items={stats.strengths} text={content?.strengths ?? ''} />
        <OpenDetailsCard stats={stats} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <title>{t('Phân tích năng lực – Smart English Exam')}</title>
      {header}
      {body}
    </div>
  );
}

function emptyHint(notEnoughData: boolean, canCreate: boolean): string {
  if (notEnoughData) return t('Làm thêm bài để mở khóa phân tích bằng AI.');
  if (!canCreate) return t('Tài khoản của bạn chưa được yêu cầu phân tích bằng AI.');
  return t(
    'Bấm "Phân tích năng lực" để AI nhận xét trình độ, giải thích từng điểm yếu và gợi ý việc nên làm.',
  );
}

function NotEnoughData({ stats }: { stats: AbilityStats }) {
  const { t } = useTranslation();
  const progress = dataProgress(stats);
  return (
    <div
      role="status"
      className="flex flex-wrap items-start gap-3 rounded-2xl bg-card shadow-card px-4 py-3 text-sm text-muted-foreground"
    >
      <Info className="mt-0.5 size-4 shrink-0 text-primary" />
      <p className="min-w-0 flex-1">
        {t(
          'Chưa đủ dữ liệu để AI phân tích: cần ít nhất {{needChoice}} câu trắc nghiệm hoặc {{needOpen}} câu Speaking/Writing đã chấm trong {{windowDays}} ngày. Bạn đang có',
          {
            needChoice: progress.needChoice,
            needOpen: progress.needOpen,
            windowDays: stats.thresholds.windowDays,
          },
        )}{' '}
        <span className="font-semibold text-foreground tabular-nums">{progress.choice}</span>{' '}
        {t('câu trắc nghiệm và')}{' '}
        <span className="font-semibold text-foreground tabular-nums">{progress.open}</span>{' '}
        {t('câu Speaking/Writing.')}
      </p>
      <ButtonLink to={PRACTICE_PATH} variant="secondary" className="h-9 w-auto px-4">
        {t('Luyện đề ngay')}
      </ButtonLink>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div aria-busy className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="h-64 animate-pulse surface-card" />
        <div className="h-64 animate-pulse surface-card" />
      </div>
      <div className="h-80 animate-pulse surface-card" />
    </div>
  );
}

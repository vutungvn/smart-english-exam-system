import { ArrowRight, BrainCircuit, LoaderCircle } from 'lucide-react';
import { useGetAbilityStatsQuery } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import {
  ANALYSIS_PATH,
  dashboardCardKind,
  firstSentence,
  itemScope,
} from '@/features/ai-analysis/analysis-meta';
import { useLatestAnalysis } from '@/features/ai-analysis/use-latest-analysis';
import { PRACTICE_PATH } from '@/features/practice/practice-meta';
import { useTranslation } from '@/i18n';

/**
 * Thẻ Phân tích AI ở Trang chủ: tóm tắt lần phân tích gần nhất, hoặc lời mời phân tích, hoặc nhắc làm
 * thêm bài khi chưa đủ dữ liệu. Lỗi tải thì ẩn (trang Phân tích có trạng thái lỗi đầy đủ)
 */
export function AiAnalysisCard({ canResult }: { canResult: boolean }) {
  const { t } = useTranslation();
  const { latest, isLoading } = useLatestAnalysis();
  const statsQuery = useGetAbilityStatsQuery(undefined, { skip: !canResult });

  if (isLoading) {
    return <div aria-busy className="h-32 animate-pulse surface-card" />;
  }
  if (!latest) return null;

  const kind = dashboardCardKind(latest, statsQuery.data?.data.enoughData);
  const analysis = latest.analysis;
  const top = analysis?.stats.weaknesses[0];

  return (
    <section
      aria-labelledby="dashboard-analysis-title"
      className="flex flex-col gap-4 surface-card p-5 sm:flex-row sm:items-center sm:p-6"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-skill-speaking-soft text-skill-speaking">
        <BrainCircuit className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <h2
          id="dashboard-analysis-title"
          className="flex flex-wrap items-center gap-2 font-bold text-foreground"
        >
          {t('Phân tích năng lực bằng AI')}
          {kind === 'ANALYZED' && latest.statsChanged && (
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-brand">
              {t('Số liệu đã thay đổi')}
            </span>
          )}
        </h2>
        {kind === 'PENDING' && (
          <p className="mt-1 flex items-center gap-2 text-sm text-brand">
            <LoaderCircle className="size-4 animate-spin" />
            {t('AI đang phân tích số liệu của bạn…')}
          </p>
        )}
        {kind === 'ANALYZED' && (
          <div className="mt-1 space-y-1 text-sm text-muted-foreground">
            {top ? (
              <p>
                {t('Ưu tiên số 1:')}{' '}
                <span className="font-semibold text-foreground">{top.name}</span>{' '}
                <span className="text-subtle">({itemScope(top)})</span>
              </p>
            ) : (
              <p>{t('Chưa có mục nào dưới ngưỡng yếu.')}</p>
            )}
            {analysis?.content && (
              <p className="line-clamp-2 wrap-break-word">
                {firstSentence(analysis.content.summary)}
              </p>
            )}
          </div>
        )}
        {kind === 'INVITE' && (
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              'AI nhận xét trình độ 4 kỹ năng, giải thích điểm yếu và gợi ý việc nên làm từ các bài bạn đã nộp.',
            )}
          </p>
        )}
        {kind === 'LOCKED' && (
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              'Làm thêm bài (ít nhất 20 câu trắc nghiệm hoặc 3 câu Speaking/Writing đã chấm) để mở khóa phân tích.',
            )}
          </p>
        )}
      </div>
      {kind === 'LOCKED' ? (
        <ButtonLink to={PRACTICE_PATH} variant="secondary" className="h-11 sm:w-auto sm:px-5">
          {t('Luyện đề')}
        </ButtonLink>
      ) : (
        <ButtonLink to={ANALYSIS_PATH} className="h-11 sm:w-auto sm:px-5">
          {kind === 'INVITE' ? t('Phân tích ngay') : t('Xem phân tích')}
          <ArrowRight />
        </ButtonLink>
      )}
    </section>
  );
}

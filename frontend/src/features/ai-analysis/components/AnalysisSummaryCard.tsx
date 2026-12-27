import { useEffect, useState } from 'react';
import { Bot, LoaderCircle, Sparkles } from 'lucide-react';
import type { AiAnalysisView } from '@/api/generated';
import { cn } from '@/lib/utils';
import { ANALYSIS_SLOW_MS, formatDateTime, isSampleAnalysis, sourceLabel } from '../analysis-meta';
import { useTranslation } from '@/i18n';

interface AnalysisSummaryCardProps {
  analysis: AiAnalysisView | null;
  /** Lời mời khi chưa có nhận xét (đủ dữ liệu hay chưa) */
  emptyHint: string;
  className?: string;
}

/** Nhận xét tổng quan: chưa có, đang phân tích, hoặc nội dung kèm nguồn (AI, theo quy tắc) */
export function AnalysisSummaryCard({ analysis, emptyHint, className }: AnalysisSummaryCardProps) {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby="analysis-summary-title"
      className={cn('rounded-3xl border border-primary/20 bg-accent/40 p-5 sm:p-6', className)}
    >
      <h2
        id="analysis-summary-title"
        className="flex items-center gap-2 text-lg font-bold text-foreground"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-card text-brand">
          <Sparkles className="size-5" />
        </span>
        {t('Nhận xét tổng quan')}
      </h2>
      {analysis ? <SummaryBody analysis={analysis} /> : <Empty hint={emptyHint} />}
    </section>
  );
}

function Empty({ hint }: { hint: string }) {
  const { t } = useTranslation();
  return (
    <div className="mt-4 flex flex-col items-start gap-2 rounded-2xl border border-dashed border-primary/30 bg-card/70 px-4 py-6">
      <Bot className="size-7 text-primary" />
      <p className="font-semibold text-foreground">{t('Chưa có nhận xét')}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}

function SummaryBody({ analysis }: { analysis: AiAnalysisView }) {
  const { t } = useTranslation();
  if (analysis.status === 'PENDING' || !analysis.content) {
    return <Pending key={analysis.id} createdAt={analysis.createdAt} />;
  }

  return (
    <div className="mt-4">
      <p className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={cn(
            'rounded-full px-2 py-0.5 font-semibold',
            analysis.source === 'AI'
              ? 'bg-card text-brand'
              : 'bg-warning-soft text-on-warning-soft',
          )}
        >
          {sourceLabel(analysis)}
        </span>
        {isSampleAnalysis(analysis) && (
          <span className="rounded-full bg-warning/20 px-2 py-0.5 font-semibold text-on-warning-soft">
            {t('Dữ liệu mẫu')}
          </span>
        )}
        {analysis.completedAt && (
          <span className="text-subtle">{formatDateTime(analysis.completedAt)}</span>
        )}
      </p>
      <p className="mt-3 leading-relaxed wrap-break-word whitespace-pre-line text-foreground">
        {analysis.content.summary}
      </p>
    </div>
  );
}

/** Đang chạy: quá ANALYSIS_SLOW_MS kể từ lúc yêu cầu thì báo hệ thống đang bận */
function Pending({ createdAt }: { createdAt: string }) {
  const { t } = useTranslation();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const remaining = new Date(createdAt).getTime() + ANALYSIS_SLOW_MS - Date.now();
    const timer = setTimeout(() => setSlow(true), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [createdAt]);

  return (
    <div role="status" aria-live="polite" className="mt-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-brand">
        <LoaderCircle className="size-4 animate-spin" />
        {t('AI đang phân tích số liệu của bạn…')}
      </p>
      <div className="mt-3 space-y-2" aria-hidden>
        <div className="h-3 w-11/12 animate-pulse rounded bg-card dark:bg-border" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-card dark:bg-border" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-card dark:bg-border" />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {slow
          ? t(
              'Hệ thống đang bận, kết quả sẽ có trong ít phút. Bạn có thể rời trang và quay lại sau.',
            )
          : t('Thường mất vài giây. Bạn có thể rời trang, kết quả vẫn được lưu lại.')}
      </p>
    </div>
  );
}

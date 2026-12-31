import { useEffect, useState } from 'react';
import { useBlocker } from 'react-router';
import { FlaskConical, Sparkles } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useGetAdminSettingsQuery,
  useGetAiUsageQuery,
  useRefreshDashboardMutation,
  type AiUsageStats,
} from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { Button } from '@/components/ui/button';
import { DashboardToolbar } from '@/features/admin/components/DashboardToolbar';
import { useDashboardFilters } from '@/features/admin/hooks/use-dashboard-filters';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { cn } from '@/lib/utils';
import { AiErrorsCard, AiModelsCard } from '../components/AiBreakdownCards';
import { AiQuotaForm } from '../components/AiQuotaForm';
import { AiTodayCard } from '../components/AiTodayCard';
import { AiUsageChartCard } from '../components/AiUsageChartCard';
import { AiUsageStatCards, AiUsageStatCardsSkeleton } from '../components/AiUsageStatCards';
import { useTranslation } from '@/i18n';

/**
 * Trang Thống kê AI `/admin/ai-usage` (SPRINT-71): lượt AI hôm nay so với hạn mức, thống kê theo kỳ
 * (lượt gọi, tỉ lệ thành công, token, độ trễ, theo tính năng, model, loại lỗi) và form hạn mức AI.
 * Kỳ xem, cách gom nằm trên URL như dashboard tổng quan; nút Làm mới dùng chung với dashboard
 */
export function AdminAiUsagePage() {
  const { t } = useTranslation();
  const { range, by, setRange, setBy, arg } = useDashboardFilters();
  const usage = useGetAiUsageQuery({ ...arg, granularity: by });
  const [refresh, refreshState] = useRefreshDashboardMutation();
  const stats = usage.data?.data;

  return (
    <div className="space-y-6">
      <title>{t('Thống kê AI – Smart English Exam')}</title>
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{t('Thống kê AI')}</h1>
          <p className="mt-1.5 text-muted-foreground">
            {t(
              'Mức sử dụng Gemini cho giải thích đáp án, phân tích năng lực, chấm Speaking/Writing và kho kiến thức, cùng hạn mức mỗi ngày.',
            )}
          </p>
        </div>
        <DashboardToolbar
          range={range}
          onRangeChange={setRange}
          generatedAt={stats?.generatedAt}
          onRefresh={() => void refresh()}
          refreshing={refreshState.isLoading}
          refreshError={refreshState.error}
        />
      </header>

      {stats?.simulated && (
        <p className="flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-on-warning-soft">
          <FlaskConical className="mt-0.5 size-4 shrink-0" />
          {t(
            'Chưa cấu hình GEMINI_API_KEY: kết quả AI là dữ liệu giả lập, số liệu dưới đây không phản ánh mức dùng Gemini thật.',
          )}
        </p>
      )}

      <AiTodayCard />

      <section aria-labelledby="ai-period-title" className="space-y-4">
        <div>
          <h2 id="ai-period-title" className="text-lg font-bold text-foreground">
            {t('Trong kỳ')}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {t(
              'Mỗi lần gọi model là một lượt, kể cả lần thử lại và chuyển sang model dự phòng; lời giải thích lấy từ bộ nhớ đệm không tính. Ngày theo giờ Việt Nam.',
            )}
          </p>
        </div>
        <PeriodStats
          stats={stats}
          loading={usage.isLoading}
          fetching={usage.isFetching}
          error={usage.error}
          onRetry={() => void usage.refetch()}
          by={by}
          onByChange={setBy}
        />
      </section>

      <QuotaSection />
    </div>
  );
}

function PeriodStats({
  stats,
  loading,
  fetching,
  error,
  onRetry,
  by,
  onByChange,
}: {
  stats?: AiUsageStats;
  loading: boolean;
  fetching: boolean;
  error: unknown;
  onRetry: () => void;
  by: AiUsageStats['granularity'];
  onByChange: (by: AiUsageStats['granularity']) => void;
}) {
  const { t } = useTranslation();
  if (loading) {
    return (
      <>
        <AiUsageStatCardsSkeleton />
        <div aria-hidden className="h-80 animate-pulse rounded-3xl bg-border/60" />
      </>
    );
  }
  if (!stats) {
    return (
      <section className="surface-card">
        <ErrorState
          message={error ? toApiError(error).message : t('Không tải được số liệu')}
          onRetry={onRetry}
        />
      </section>
    );
  }
  if (stats.summary.calls === 0) {
    return (
      <section className="surface-card">
        <EmptyState
          icon={Sparkles}
          title={t('Chưa có lượt gọi AI trong kỳ này')}
          description={t(
            'Học viên dùng giải thích đáp án hoặc nộp bài Speaking/Writing thì số liệu sẽ hiện ở đây. Thử chọn kỳ dài hơn.',
          )}
        />
      </section>
    );
  }

  return (
    // Đổi kỳ, làm mới: giữ số cũ và làm mờ trong lúc tải, không nháy khung chờ
    <div
      aria-busy={fetching}
      className={cn('space-y-6 transition-opacity', fetching && 'opacity-60')}
    >
      <AiUsageStatCards summary={stats.summary} explanationCache={stats.explanationCache} />
      <AiUsageChartCard points={stats.points} by={by} onByChange={onByChange} fetching={fetching} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AiModelsCard models={stats.models} calls={stats.summary.calls} />
        <AiErrorsCard errors={stats.errors} />
      </div>
    </div>
  );
}

/** Form hạn mức AI; rời trang khi chưa lưu thì hỏi lại như trang Cấu hình */
function QuotaSection() {
  const { t } = useTranslation();
  // Hạn mức có thể vừa được sửa ở tab khác: mở trang là tải lại
  const { data, error, isLoading, refetch } = useGetAdminSettingsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const settings = data?.data;
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );

  return (
    <>
      {isLoading ? (
        <div aria-hidden className="h-96 animate-pulse rounded-3xl bg-border/60" />
      ) : !settings ? (
        <section className="surface-card">
          <ErrorState
            message={error ? toApiError(error).message : t('Không tải được hạn mức AI')}
            onRetry={() => void refetch()}
          />
        </section>
      ) : (
        <AiQuotaForm settings={settings} onDirtyChange={setDirty} />
      )}

      <AppDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title={t('Rời trang khi chưa lưu?')}
        description={t('Thay đổi hạn mức AI chưa lưu sẽ mất.')}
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
        <p className="text-sm text-muted-foreground">
          {t('Bấm Lưu ở khối Hạn mức AI nếu muốn giữ thay đổi.')}
        </p>
      </AppDialog>
    </>
  );
}

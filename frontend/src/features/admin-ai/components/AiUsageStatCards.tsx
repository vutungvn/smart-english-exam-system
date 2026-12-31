import { Activity, CircleCheck, Coins, Timer } from 'lucide-react';
import type { AiExplanationCacheStats, AiUsageSummary } from '@/api/generated';
import { formatNumber, formatPercent } from '@/features/admin/dashboard-meta';
import { StatCard, StatCardSkeleton, StatRow } from '@/features/admin/components/StatCard';
import { formatLatency, formatTokens } from '../ai-meta';
import { useTranslation } from '@/i18n';

interface Props {
  summary: AiUsageSummary;
  explanationCache: AiExplanationCacheStats;
}

/** Bốn thẻ chỉ số của kỳ: lượt gọi, tỉ lệ thành công, token, độ trễ */
export function AiUsageStatCards({ summary, explanationCache }: Props) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title={t('Lượt gọi AI')}
        icon={Activity}
        tone="bg-accent text-primary"
        value={formatNumber(summary.calls)}
        caption={t('Kể cả lần thử lại, model dự phòng')}
      >
        <StatRow label={t('Học viên đã dùng AI')} value={formatNumber(summary.users)} />
        <StatRow
          label={t('Giải thích lấy từ cache')}
          value={formatPercent(explanationCache.hitRate)}
        />
      </StatCard>

      <StatCard
        title={t('Tỉ lệ thành công')}
        icon={CircleCheck}
        tone="bg-success-soft text-success"
        value={formatPercent(summary.successRate)}
        caption={t('{{success}} lượt thành công', { success: formatNumber(summary.success) })}
      >
        <StatRow label={t('Lỗi khi gọi')} value={formatNumber(summary.failed)} />
        <StatRow label={t('Sai cấu trúc')} value={formatNumber(summary.invalidOutput)} />
      </StatCard>

      <StatCard
        title="Token"
        icon={Coins}
        tone="bg-warning-soft text-on-warning-soft"
        value={formatTokens(summary.inputTokens + summary.outputTokens)}
        caption={t('Gói miễn phí, không quy ra tiền')}
      >
        <StatRow label={t('Gửi đi')} value={formatTokens(summary.inputTokens)} />
        <StatRow label={t('Nhận về (gồm suy nghĩ)')} value={formatTokens(summary.outputTokens)} />
      </StatCard>

      <StatCard
        title={t('Độ trễ trung bình')}
        icon={Timer}
        tone="bg-skill-speaking-soft text-skill-speaking"
        value={formatLatency(summary.avgLatencyMs)}
        caption={t('Chỉ tính lượt thành công')}
      >
        <StatRow label={t('95% lượt nhanh hơn')} value={formatLatency(summary.p95LatencyMs)} />
      </StatCard>
    </div>
  );
}

export function AiUsageStatCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <StatCardSkeleton key={index} />
      ))}
    </div>
  );
}

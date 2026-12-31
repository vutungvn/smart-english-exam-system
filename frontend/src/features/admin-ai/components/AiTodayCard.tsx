import { CalendarClock, TriangleAlert } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useGetAiTodayQuery, type AiTodayStats } from '@/api/generated';
import { formatNumber } from '@/features/admin/dashboard-meta';
import { cn } from '@/lib/utils';
import {
  AI_FEATURES,
  EMBEDDING_FEATURE,
  formatResetTime,
  TODAY_WARNING_RATIO,
  usedPercent,
  type AiFeatureKey,
} from '../ai-meta';
import { useTranslation } from '@/i18n';

/** Số liệu hôm nay luôn là số thực (không lưu tạm): hỏi lại mỗi phút khi đang mở trang */
const POLL_MS = 60_000;

/**
 * Khối "Hôm nay": lượt đã dùng so với tổng hạn mức, phần của từng tính năng, giờ làm mới.
 * Đếm theo hạn mức (mỗi yêu cầu thành công một lượt), ngày theo giờ Thái Bình Dương như Gemini
 */
export function AiTodayCard() {
  const { t } = useTranslation();
  const { data, error, isLoading, refetch } = useGetAiTodayQuery(undefined, {
    pollingInterval: POLL_MS,
    refetchOnMountOrArgChange: true,
  });
  const today = data?.data;

  return (
    <section aria-labelledby="ai-today-title" className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="ai-today-title" className="text-lg font-bold text-foreground">
            {t('Hôm nay')}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {t('Lượt đã dùng so với hạn mức, mỗi yêu cầu thành công tính một lượt')}
          </p>
        </div>
        {today && (
          <p className="flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
            <CalendarClock className="size-3.5" />
            {t('Làm mới lúc {{resetAt}}', { resetAt: formatResetTime(today.resetAt) })}
          </p>
        )}
      </div>

      {isLoading ? (
        <div aria-hidden className="mt-5 h-36 animate-pulse rounded-2xl bg-border/60" />
      ) : error && !today ? (
        <div className="mt-5 flex flex-col items-center gap-2 rounded-2xl bg-surface-low px-6 py-8 text-center text-sm text-muted-foreground">
          {toApiError(error).message}
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-semibold text-primary hover:text-brand"
          >
            {t('Thử lại')}
          </button>
        </div>
      ) : (
        today && <TodayBody today={today} />
      )}
    </section>
  );
}

function TodayBody({ today }: { today: AiTodayStats }) {
  const { t } = useTranslation();
  const percent = usedPercent(today.used, today.budget);
  const over = today.used >= today.budget;
  const warning = !over && today.used >= today.budget * TODAY_WARNING_RATIO;
  const explanationStopped = today.used >= today.explanationCap;
  const sharedDetail = explanationStopped
    ? t('Đang tạm dừng: tổng lượt đã chạm mức dành cho giải thích, phân tích và trợ giảng')
    : t('Dừng khi tổng lượt đạt {{explanationCap}}', {
        explanationCap: formatNumber(today.explanationCap),
      });

  return (
    <div className="mt-5 space-y-5">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-3xl font-bold text-foreground tabular-nums">
            {formatNumber(today.used)}
            <span className="text-lg font-semibold text-muted-foreground">
              {' '}
              {t('/ {{budget}} lượt', { budget: formatNumber(today.budget) })}
            </span>
          </p>
          <span
            className={cn(
              'text-sm font-semibold tabular-nums',
              over
                ? 'text-destructive'
                : warning
                  ? 'text-on-warning-soft'
                  : 'text-muted-foreground',
            )}
          >
            {percent}%
          </span>
        </div>
        <div
          role="meter"
          aria-label={t('Tổng lượt AI đã dùng hôm nay')}
          aria-valuemin={0}
          aria-valuemax={today.budget}
          aria-valuenow={Math.min(today.used, today.budget)}
          className="relative mt-3 h-3 overflow-hidden rounded-full bg-background"
        >
          {/* Mỗi tính năng một đoạn màu; vạch dọc là mức giải thích, phân tích, trợ giảng tạm dừng */}
          <div className="flex h-full">
            {AI_FEATURES.map(({ key, color }) => (
              <div
                key={key}
                className="h-full"
                style={{
                  width: `${Math.min(100, (featureUsed(today, key) / Math.max(today.budget, 1)) * 100)}%`,
                  background: color,
                }}
              />
            ))}
          </div>
          <span
            aria-hidden
            className="absolute inset-y-0 w-0.5 bg-subtle"
            style={{ left: `${Math.min(100, (today.explanationCap / today.budget) * 100)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-subtle">
          {t(
            'Vạch xám: giải thích đáp án, phân tích năng lực và trợ giảng tạm dừng khi tổng lượt chạm {{explanationCap}}, phần sau vạch giữ cho chấm Speaking/Writing.',
            { explanationCap: formatNumber(today.explanationCap) },
          )}
        </p>
      </div>

      {(over || warning) && (
        <p
          role="status"
          className={cn(
            'flex items-start gap-2 rounded-2xl px-4 py-3 text-sm font-medium',
            over ? 'bg-danger-soft text-on-danger-soft' : 'bg-warning-soft text-on-warning-soft',
          )}
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          {over
            ? today.used > today.budget
              ? t('Số lượt đã dùng vượt hạn mức mới. AI tạm dừng tới giờ làm mới.')
              : t('Đã dùng hết lượt AI hôm nay. Bài Speaking/Writing chờ chấm sang ngày mới.')
            : t('Đã dùng từ 80% lượt AI hôm nay.')}
        </p>
      )}

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {AI_FEATURES.map(({ key, label, color }) => (
          <FeatureStat
            key={key}
            label={t(label)}
            color={color}
            used={featureUsed(today, key)}
            detail={
              key === 'swGrading'
                ? t('Giữ riêng {{swGradingReserved}} lượt, được dùng cả phần còn trống', {
                    swGradingReserved: formatNumber(today.swGradingReserved),
                  })
                : sharedDetail
            }
          />
        ))}
      </dl>

      <EmbeddingUsage used={today.embeddingUsed} limit={today.embeddingLimit} />
    </div>
  );
}

/** Kho kiến thức của trợ giảng AI: model và hạn mức riêng, không cộng vào tổng lượt ở trên */
function EmbeddingUsage({ used, limit }: { used: number; limit: number }) {
  const { t } = useTranslation();
  const { label, color } = EMBEDDING_FEATURE;
  return (
    <div className="border-t border-border pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span aria-hidden className="size-2.5 rounded-full" style={{ background: color }} />
          {t(label)}
        </p>
        <p className="text-sm font-semibold text-foreground tabular-nums">
          {formatNumber(used)}{' '}
          <span className="font-medium text-muted-foreground">
            {t('/ {{limit}} đoạn', { limit: formatNumber(limit) })}
          </span>
        </p>
      </div>
      <div
        role="meter"
        aria-label={t('Số đoạn đã tạo vector hôm nay')}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        className="mt-2 h-2 overflow-hidden rounded-full bg-background"
      >
        <div
          className="h-full"
          style={{ width: `${Math.min(100, usedPercent(used, limit))}%`, background: color }}
        />
      </div>
      <p className="mt-2 text-xs text-subtle">
        {used >= limit
          ? t('Đã hết lượt hôm nay. Phần còn lại tự làm tiếp sau giờ làm mới.')
          : t('Hạn mức riêng, không tính vào tổng lượt ở trên.')}
      </p>
    </div>
  );
}

function featureUsed(today: AiTodayStats, key: AiFeatureKey): number {
  const used: Record<AiFeatureKey, number> = {
    explanation: today.explanationUsed,
    analysis: today.analysisUsed,
    chat: today.chatUsed,
    swGrading: today.swGradingUsed,
  };
  return used[key];
}

function FeatureStat({
  label,
  color,
  used,
  detail,
}: {
  label: string;
  color: string;
  used: number;
  detail: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl border border-border px-4 py-3">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground">
        <span aria-hidden className="size-2.5 rounded-full" style={{ background: color }} />
        {label}
      </dt>
      <dd className="mt-1 text-xl font-bold text-foreground tabular-nums">
        {formatNumber(used)}{' '}
        <span className="text-sm font-medium text-muted-foreground">{t('lượt')}</span>
      </dd>
      <dd className="mt-0.5 text-xs text-subtle">{detail}</dd>
    </div>
  );
}

import { RefreshCw } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { cn } from '@/lib/utils';
import { DASHBOARD_RANGES, formatGeneratedAt, type DashboardRange } from '../dashboard-meta';
import { useTranslation } from '@/i18n';

interface DashboardToolbarProps {
  range: DashboardRange;
  onRangeChange: (range: DashboardRange) => void;
  /** Thời điểm server tổng hợp số liệu (có thể lấy từ cache 5 phút) */
  generatedAt?: string;
  /** Xóa cache số liệu ở server; mutation có invalidatesTags nên số liệu tự tải lại */
  onRefresh: () => void;
  refreshing: boolean;
  refreshError?: unknown;
}

/** Chọn kỳ xem, thời điểm cập nhật và nút Làm mới; dùng cho tổng quan quản trị và giáo viên */
export function DashboardToolbar({
  range,
  onRangeChange,
  generatedAt,
  onRefresh,
  refreshing,
  refreshError,
}: DashboardToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SegmentedControl
          label={t('Kỳ xem')}
          value={range}
          onChange={(value) => value && onRangeChange(value)}
          options={DASHBOARD_RANGES.map((item) => ({ value: item.key, label: t(item.label) }))}
          className="flex sm:w-96"
        />
        <Button
          variant="outline"
          size="lg"
          disabled={refreshing}
          onClick={onRefresh}
          className="h-11 rounded-xl px-3.5 font-semibold"
        >
          <RefreshCw className={cn(refreshing && 'animate-spin')} />
          {t('Làm mới')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {refreshError
          ? t('Làm mới thất bại: {{message}}', { message: toApiError(refreshError).message })
          : generatedAt &&
            t('Cập nhật lúc {{generatedAt}}', { generatedAt: formatGeneratedAt(generatedAt) })}
      </p>
    </div>
  );
}

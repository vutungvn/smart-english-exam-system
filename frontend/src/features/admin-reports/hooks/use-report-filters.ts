import { useSearchParams } from 'react-router';
import type { DashboardGranularity } from '@/api/generated';
import {
  DASHBOARD_RANGES,
  DEFAULT_RANGE,
  defaultGranularity,
  GRANULARITIES,
  rangeToArg,
  type DashboardRange,
} from '@/features/admin/dashboard-meta';
import { REPORT_TAB_KEYS, type ReportTab } from '../report-meta';

const RANGE_KEYS = DASHBOARD_RANGES.map((item) => item.key);
const GRANULARITY_KEYS = GRANULARITIES.map((item) => item.value);

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return allowed.find((item) => item === value);
}

/**
 * Tab, kỳ xem, cách gom biểu đồ nằm trên URL (?tab=ai&range=90d&by=week): tải lại trang hay gửi
 * link vẫn đúng báo cáo. Bộ lọc riêng của từng bảng nằm trong state của tab
 */
export function useReportFilters() {
  const [params, setParams] = useSearchParams();
  const tab = oneOf(params.get('tab'), REPORT_TAB_KEYS) ?? 'students';
  const range = oneOf(params.get('range'), RANGE_KEYS) ?? DEFAULT_RANGE;
  const by = oneOf(params.get('by'), GRANULARITY_KEYS) ?? defaultGranularity(range);

  const write = (next: { tab: ReportTab; range: DashboardRange; by: DashboardGranularity }) => {
    const search = new URLSearchParams();
    if (next.tab !== 'students') search.set('tab', next.tab);
    if (next.range !== DEFAULT_RANGE) search.set('range', next.range);
    if (next.by !== defaultGranularity(next.range)) search.set('by', next.by);
    setParams(search, { replace: true });
  };

  return {
    tab,
    range,
    by,
    setTab: (next: ReportTab) => write({ tab: next, range, by }),
    /** Đổi kỳ thì cách gom về mặc định của kỳ đó */
    setRange: (next: DashboardRange) => write({ tab, range: next, by: defaultGranularity(next) }),
    setBy: (next: DashboardGranularity) => write({ tab, range, by: next }),
    /** from/to gửi API (yyyy-MM-dd, giờ Việt Nam) */
    arg: rangeToArg(range),
  };
}

import { useGetLatestAnalysisQuery } from '@/api/generated';
import { ANALYSIS_POLL_MS } from './analysis-meta';

/**
 * Lần phân tích mới nhất. Lượt mới nhất còn đang chạy thì hỏi lại định kỳ tới khi xong: subscription
 * thứ hai chỉ bật khi PENDING (RTK Query lấy chu kỳ ngắn nhất của các subscription), rời trang thì
 * cả hai cùng hủy. Lỗi mạng tạm thời vẫn giữ dữ liệu cũ và tiếp tục hỏi
 */
export function useLatestAnalysis({ skip = false }: { skip?: boolean } = {}) {
  const query = useGetLatestAnalysisQuery(undefined, { skip, refetchOnMountOrArgChange: true });
  const pending = query.data?.data.analysis?.status === 'PENDING';
  useGetLatestAnalysisQuery(undefined, {
    skip: skip || !pending,
    pollingInterval: ANALYSIS_POLL_MS,
  });
  return { ...query, latest: query.data?.data, pending };
}

import { useSearchParams } from 'react-router';
import type { ListTeacherApplicationsApiArg, TeacherApplicationQueue } from '@/api/generated';
import { QUEUE_OPTIONS } from '../labels';

export interface ApplicationFilters {
  queue: TeacherApplicationQueue;
  q?: string;
  page: number;
  limit: number;
}

export const PAGE_SIZES = [10, 20, 50] as const;
const DEFAULT_LIMIT = 10;
const DEFAULT_QUEUE: TeacherApplicationQueue = 'PENDING';
const QUEUES = QUEUE_OPTIONS.map((option) => option.value);

function positiveInt(value: string | null): number | undefined {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/**
 * Tab, từ khóa, trang nằm trên URL (?queue=REVIEWED&q=abc&page=2): tải lại trang hay bấm Back từ
 * trang chi tiết vẫn đúng chỗ. Giá trị lạ trên URL bị bỏ qua
 */
export function useApplicationFilters() {
  const [params, setParams] = useSearchParams();

  const limit = Number(params.get('limit'));
  const filters: ApplicationFilters = {
    queue: QUEUES.find((queue) => queue === params.get('queue')) ?? DEFAULT_QUEUE,
    q: params.get('q') ?? undefined,
    page: positiveInt(params.get('page')) ?? 1,
    limit: PAGE_SIZES.some((size) => size === limit) ? limit : DEFAULT_LIMIT,
  };

  /** Đổi tab, từ khóa, số dòng thì về trang 1; giá trị mặc định thì xóa khỏi URL cho gọn */
  const update = (patch: Partial<ApplicationFilters>) => {
    const next = { ...filters, page: 1, ...patch };
    const search = new URLSearchParams();
    if (next.queue !== DEFAULT_QUEUE) search.set('queue', next.queue);
    if (next.q) search.set('q', next.q);
    if (next.page > 1) search.set('page', String(next.page));
    if (next.limit !== DEFAULT_LIMIT) search.set('limit', String(next.limit));
    setParams(search, { replace: true });
  };

  return { filters, update };
}

/** Tham số gửi API: bỏ các trường undefined (RTK Query cache theo tham số) */
export function toListArg(filters: ApplicationFilters): ListTeacherApplicationsApiArg {
  return {
    queue: filters.queue,
    q: filters.q || undefined,
    page: filters.page,
    limit: filters.limit,
  };
}

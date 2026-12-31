import { useSearchParams } from 'react-router';
import type { ListPublishedExamsApiArg, ScoringScale, Skill } from '@/api/generated';
import { SKILLS } from '@/features/question-bank/toeic';
import { SCALE_OPTIONS } from '../practice-meta';

export interface CatalogFilters {
  skill?: Skill;
  scoringScale?: ScoringScale;
  q?: string;
  page: number;
  limit: number;
}

/** Lưới 3 cột: số đề mỗi trang là bội số của 3 */
export const CATALOG_PAGE_SIZES = [9, 18, 36] as const;
const DEFAULT_LIMIT = 9;

/**
 * Bộ lọc trang Luyện đề thi trên URL (?skill=READING&q=ets&page=2): nút "Luyện ngay" và ô tìm nhanh
 * ở thanh trên mở trang với bộ lọc sẵn; tải lại trang, bấm Back vẫn giữ
 */
export function useCatalogFilters() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page'));
  const filters: CatalogFilters = {
    skill: SKILLS.find((item) => item === params.get('skill')),
    scoringScale: SCALE_OPTIONS.find((item) => item === params.get('type')),
    q: params.get('q') ?? undefined,
    page: Number.isInteger(page) && page > 0 ? page : 1,
    limit: CATALOG_PAGE_SIZES.map(String).includes(params.get('limit') ?? '')
      ? Number(params.get('limit'))
      : DEFAULT_LIMIT,
  };

  /** Đổi bộ lọc thì về trang 1; giá trị mặc định không ghi lên URL */
  const update = (patch: Partial<CatalogFilters>) => {
    const next = { ...filters, page: 1, ...patch };
    const search = new URLSearchParams();
    if (next.skill) search.set('skill', next.skill);
    if (next.scoringScale) search.set('type', next.scoringScale);
    if (next.q) search.set('q', next.q);
    if (next.page > 1) search.set('page', String(next.page));
    if (next.limit !== DEFAULT_LIMIT) search.set('limit', String(next.limit));
    setParams(search, { replace: true });
  };

  const hasFilters = Boolean(filters.skill || filters.scoringScale || filters.q);
  return { filters, update, hasFilters };
}

export function toCatalogArg(filters: CatalogFilters): ListPublishedExamsApiArg {
  return { ...filters, q: filters.q || undefined };
}

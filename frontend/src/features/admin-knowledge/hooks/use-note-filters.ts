import { useSearchParams } from 'react-router';
import type {
  KnowledgeNoteCategory,
  KnowledgeNoteStatus,
  ListKnowledgeNotesApiArg,
  Skill,
} from '@/api/generated';
import { SKILLS } from '@/features/question-bank/toeic';
import { CATEGORIES, STATUSES } from '../labels';

export interface NoteFilters {
  q?: string;
  category?: KnowledgeNoteCategory;
  skill?: Skill;
  status?: KnowledgeNoteStatus;
  page: number;
  limit: number;
}

export const PAGE_SIZES = [10, 20, 50] as const;
const DEFAULT_LIMIT = 10;

/** Bộ lọc, trang nằm trên URL: sửa xong một ghi chú quay lại vẫn đúng chỗ. Giá trị lạ bị bỏ qua */
export function useNoteFilters() {
  const [params, setParams] = useSearchParams();
  const pick = <T extends string>(values: readonly T[], key: string) =>
    values.find((value) => value === params.get(key));

  const page = Number(params.get('page'));
  const limit = Number(params.get('limit'));
  const filters: NoteFilters = {
    q: params.get('q') ?? undefined,
    category: pick(CATEGORIES, 'category'),
    skill: pick(SKILLS, 'skill'),
    status: pick(STATUSES, 'status'),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    limit: PAGE_SIZES.some((size) => size === limit) ? limit : DEFAULT_LIMIT,
  };
  const filtered = Boolean(filters.q || filters.category || filters.skill || filters.status);

  /** Đổi bộ lọc, số dòng thì về trang 1; giá trị mặc định thì bỏ khỏi URL cho gọn */
  const update = (patch: Partial<NoteFilters>) => {
    const next = { ...filters, page: 1, ...patch };
    const search = new URLSearchParams();
    for (const key of ['q', 'category', 'skill', 'status'] as const) {
      if (next[key]) search.set(key, next[key]);
    }
    if (next.page > 1) search.set('page', String(next.page));
    if (next.limit !== DEFAULT_LIMIT) search.set('limit', String(next.limit));
    setParams(search, { replace: true });
  };
  const clear = () =>
    update({ q: undefined, category: undefined, skill: undefined, status: undefined });

  return { filters, filtered, update, clear };
}

/** Tham số gửi API: bỏ từ khóa rỗng (RTK Query cache theo tham số) */
export function toListArg(filters: NoteFilters): ListKnowledgeNotesApiArg {
  return { ...filters, q: filters.q || undefined };
}

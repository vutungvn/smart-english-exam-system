import { FileSearch } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useListInProgressAttemptsQuery,
  useListPublishedExamsQuery,
  type ScoringScale,
  type Skill,
} from '@/api/generated';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { SearchInput } from '@/features/exams/components/SearchInput';
import { FilterSelect, SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { SKILL_META, SKILLS } from '@/features/question-bank/toeic';
import { cn } from '@/lib/utils';
import { ContinueBanner } from '../components/ContinueBanner';
import { ExamCatalogCard } from '../components/ExamCatalogCard';
import { CATALOG_PAGE_SIZES, toCatalogArg, useCatalogFilters } from '../hooks/use-catalog-filters';
import { SCALE_META, SCALE_OPTIONS } from '../practice-meta';

/** Trang "Luyện đề thi": đề đã xuất bản, bài đang làm dở */
export function PracticeExamsPage() {
  const { filters, update, hasFilters } = useCatalogFilters();
  const { skill, scoringScale, q, page, limit } = filters;

  const { data, error, isLoading, isFetching, refetch } = useListPublishedExamsQuery(
    toCatalogArg(filters),
  );
  const inProgress = useListInProgressAttemptsQuery();
  const exams = data?.data ?? [];
  const meta = data?.meta;
  const latest = inProgress.data?.data[0];

  return (
    <div className="space-y-6">
      <title>Luyện đề thi – Smart English Exam</title>
      <PageHeader
        title="Luyện đề thi"
        description="Chọn đề để làm cả đề có tính giờ, hoặc luyện riêng từng Part không tính giờ."
      />

      {latest && <ContinueBanner attempt={latest} />}

      <section
        aria-label="Bộ lọc đề"
        className="flex flex-col gap-3 surface-card p-4 sm:p-5 xl:flex-row xl:items-center"
      >
        <SegmentedControl<Skill>
          label="Kỹ năng"
          value={skill}
          onChange={(value) => update({ skill: value })}
          options={[
            { label: 'Tất cả' },
            ...SKILLS.map((item) => ({ value: item, label: SKILL_META[item].label })),
          ]}
          className="grid grid-cols-3 sm:flex xl:shrink-0"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_240px] xl:flex-1">
          <SearchInput
            value={q}
            onSearch={(value) => update({ q: value })}
            placeholder="Tìm theo tên đề…"
          />
          <div className="[&>div>label]:sr-only">
            <FilterSelect
              label="Loại đề"
              value={scoringScale ?? ''}
              placeholder="Mọi loại đề"
              onChange={(value) =>
                update({ scoringScale: (value || undefined) as ScoringScale | undefined })
              }
            >
              {SCALE_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  {SCALE_META[item].label}
                </option>
              ))}
            </FilterSelect>
          </div>
        </div>
        {meta && (
          <p className="self-start rounded-full bg-accent px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-brand-deep tabular-nums xl:self-center">
            {meta.total} đề
          </p>
        )}
      </section>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 xl:gap-6" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-96 animate-pulse surface-card" />
          ))}
        </div>
      ) : error && !data ? (
        <div className="surface-card">
          <ErrorState message={toApiError(error).message} onRetry={() => void refetch()} />
        </div>
      ) : exams.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={FileSearch}
            title={hasFilters ? 'Không có đề phù hợp' : 'Chưa có đề nào'}
            description={
              hasFilters
                ? 'Thử bỏ bớt điều kiện lọc hoặc đổi từ khóa.'
                : 'Giáo viên chưa xuất bản đề thi nào. Hãy quay lại sau nhé.'
            }
          />
        </div>
      ) : (
        <div
          aria-busy={isFetching}
          className={cn(
            'grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3 xl:gap-6',
            isFetching && 'opacity-60',
          )}
        >
          {exams.map((exam) => (
            <ExamCatalogCard key={exam.id} exam={exam} />
          ))}
        </div>
      )}

      {meta && meta.total > limit && (
        <div className="surface-card px-5 py-4">
          <Pagination
            page={page}
            totalPages={meta.totalPages}
            limit={limit}
            pageSizes={CATALOG_PAGE_SIZES}
            onPageChange={(value) => update({ page: value })}
            onLimitChange={(value) => update({ limit: value })}
          />
        </div>
      )}
    </div>
  );
}

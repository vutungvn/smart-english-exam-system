import { RotateCcw } from 'lucide-react';
import { SearchInput } from '@/features/exams/components/SearchInput';
import { FilterSelect, SegmentedControl } from '@/features/question-bank/components/FilterControls';
import type { UserStatus } from '@/api/generated';
import type { UserFilters as Filters } from '../hooks/use-user-filters';
import {
  MANAGED_ROLES,
  ROLE_META,
  SORT_OPTIONS,
  STATUS_META,
  USER_STATUSES,
  type AdminUserSort,
} from '../labels';
import { useTranslation } from '@/i18n';

interface UserFiltersProps {
  filters: Filters;
  hasFilters: boolean;
  onChange: (patch: Partial<Filters>) => void;
  onClear: () => void;
}

export function UserFilters({ filters, hasFilters, onChange, onClear }: UserFiltersProps) {
  const { t } = useTranslation();
  return (
    <section aria-label={t('Bộ lọc người dùng')} className="surface-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <SearchInput
          value={filters.q}
          onSearch={(q) => onChange({ q })}
          placeholder={t('Tìm theo họ tên hoặc email…')}
          className="xl:flex-1"
        />

        <SegmentedControl
          label={t('Vai trò')}
          value={filters.role}
          onChange={(role) => onChange({ role })}
          options={[
            { label: t('Tất cả') },
            ...MANAGED_ROLES.map((role) => ({ value: role, label: t(ROLE_META[role].label) })),
          ]}
          className="flex xl:shrink-0"
        />

        <div className="grid grid-cols-2 gap-3 xl:w-96 [&>div>label]:sr-only">
          <FilterSelect
            label={t('Trạng thái')}
            value={filters.status ?? ''}
            placeholder={t('Tất cả trạng thái')}
            onChange={(value) =>
              onChange({ status: (value || undefined) as UserStatus | undefined })
            }
          >
            {USER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(STATUS_META[status].label)}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t('Sắp xếp')}
            value={filters.sort}
            onChange={(value) => onChange({ sort: value as AdminUserSort })}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </FilterSelect>
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap text-primary transition-colors hover:bg-accent"
          >
            <RotateCcw className="size-4" />
            {t('Xóa bộ lọc')}
          </button>
        )}
      </div>
    </section>
  );
}

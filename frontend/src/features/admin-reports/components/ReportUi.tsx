import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatPct, scoreTone } from '../report-meta';

/** Khung trắng bo góc của mỗi khối báo cáo */
export function ReportCard({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={cn(
        'flex flex-col rounded-3xl border border-border bg-white shadow-2xs',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      <div className={cn('flex-1 px-5 pt-4 pb-5 sm:px-6', bodyClassName)}>{children}</div>
    </section>
  );
}

/** Thẻ số liệu nhỏ: nhãn, số lớn, dòng phụ */
export function KpiTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'bg-accent text-brand',
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  /** Màu nền + chữ của ô biểu tượng */
  tone?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-3xl border border-border bg-white p-5 shadow-2xs">
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-2 text-2xl font-bold text-foreground tabular-nums sm:text-3xl">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {Icon && (
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', tone)}>
          <Icon className="size-5" />
        </span>
      )}
    </div>
  );
}

/** Lưới thẻ số liệu: 1 cột ở 375px, 2 cột từ sm, 3 cột từ xl */
export const KPI_GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3';

export function KpiSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className={KPI_GRID}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          aria-hidden
          className="h-32 animate-pulse rounded-3xl border border-border bg-white p-5 shadow-2xs"
        >
          <div className="h-4 w-28 rounded bg-slate-100" />
          <div className="mt-3 h-8 w-20 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

/** Ô trống thay cho biểu đồ khi kỳ này chưa có số liệu */
export function ChartEmpty({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-6 text-center">
      <Icon className="size-8 text-subtle" />
      <p className="font-semibold text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

/** Thanh tỉ lệ kèm số %, màu theo mức (thấp đỏ, vừa vàng, cao xanh) */
export function PercentBar({
  value,
  tone,
  className,
}: {
  value: number | null;
  /** Màu cố định thay cho màu theo mức */
  tone?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="h-2 w-16 shrink-0 overflow-hidden rounded-full bg-slate-100 sm:w-20">
        <div
          className={cn('h-full rounded-full', tone ?? scoreTone(value))}
          style={{ width: `${Math.min(100, Math.max(0, value ?? 0))}%` }}
        />
      </div>
      <span className="text-sm font-semibold text-foreground tabular-nums">{formatPct(value)}</span>
    </div>
  );
}

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Cột số: căn phải */
  numeric?: boolean;
  className?: string;
}

/**
 * Bảng số liệu: màn hẹp cuộn ngang (bảng báo cáo nhiều cột, đổi sang thẻ sẽ mất khả năng so sánh
 * theo cột), cột đầu dính bên trái để luôn biết đang xem dòng nào
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  fetching = false,
  minWidth = 'min-w-200',
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  fetching?: boolean;
  minWidth?: string;
  caption: string;
}) {
  return (
    <div
      aria-busy={fetching}
      className={cn('overflow-x-auto transition-opacity', fetching && 'opacity-60')}
    >
      <table className={cn('w-full text-left text-sm', minWidth)}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-xs font-semibold tracking-wider whitespace-nowrap text-subtle uppercase">
            {columns.map((column, index) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-4 py-3',
                  index === 0 && 'sticky left-0 z-10 bg-white pl-5',
                  index === columns.length - 1 && 'pr-5',
                  column.numeric && 'text-right',
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="group transition-colors hover:bg-slate-50">
              {columns.map((column, index) => (
                <td
                  key={column.key}
                  className={cn(
                    'px-4 py-3 text-slate-700',
                    index === 0 && 'sticky left-0 z-10 bg-white pl-5 group-hover:bg-slate-50',
                    index === columns.length - 1 && 'pr-5',
                    column.numeric && 'text-right whitespace-nowrap tabular-nums',
                    column.className,
                  )}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden className="space-y-3 px-5 py-4">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-10 animate-pulse rounded-xl bg-slate-100" />
      ))}
    </div>
  );
}

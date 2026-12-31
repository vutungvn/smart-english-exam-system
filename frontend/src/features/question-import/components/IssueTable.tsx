import { useState } from 'react';
import type { ImportIssue } from '@/api/generated';
import { cn } from '@/lib/utils';
import { SHEET_META, SHEET_ORDER, type IssueSheet } from '../import-meta';
import { useTranslation } from '@/i18n';

interface IssueTableProps {
  issues: ImportIssue[];
  /** Tổng số thật (response chỉ trả tối đa 500 dòng đầu) */
  total: number;
  tone: 'error' | 'warning';
}

/** Danh sách lỗi/cảnh báo, lọc theo sheet. Màn rộng là bảng, màn hẹp là thẻ */
export function IssueTable({ issues, total, tone }: IssueTableProps) {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<IssueSheet>();
  const counts = SHEET_ORDER.map((key) => ({
    key,
    count: issues.filter((issue) => issue.sheet === key).length,
  })).filter((item) => item.count > 0);
  const shown = sheet ? issues.filter((issue) => issue.sheet === sheet) : issues;
  const columnPill =
    tone === 'error' ? 'bg-danger-soft text-destructive' : 'bg-warning-soft text-on-warning-soft';

  if (issues.length === 0) {
    return (
      <p className="px-5 py-12 text-center text-sm text-subtle sm:px-6">
        {tone === 'error' ? t('Không có lỗi nào.') : t('Không có cảnh báo nào.')}
      </p>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2 px-5 pt-4 sm:px-6">
        {[
          { key: undefined, label: t('Tất cả ({{issuesCount}})', { issuesCount: issues.length }) },
          ...counts.map(({ key, count }) => ({
            key,
            label: `${key === 'media' ? t('Thư mục media') : key === 'file' ? t('Cấu trúc tệp') : `Sheet ${key}`} (${count})`,
          })),
        ].map((chip) => (
          <button
            key={chip.key ?? 'all'}
            type="button"
            aria-pressed={sheet === chip.key}
            onClick={() => setSheet(chip.key)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
              sheet === chip.key
                ? 'border-primary bg-accent text-brand'
                : 'border-border bg-card text-muted-foreground hover:border-primary/40',
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Màn rộng: bảng */}
      <div className="mt-3 hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-low text-left text-xs font-semibold text-muted-foreground">
              <th className="px-6 py-3 font-semibold">Sheet</th>
              <th className="px-3 py-3 text-right font-semibold">{t('Dòng')}</th>
              <th className="px-3 py-3 font-semibold">{t('Cột')}</th>
              <th className="px-6 py-3 font-semibold">{t('Nội dung')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((issue, index) => (
              <tr key={index} className="align-top">
                <td className="px-6 py-3">
                  <SheetPill sheet={issue.sheet} />
                </td>
                <td className="px-3 py-3 text-right font-semibold text-foreground tabular-nums">
                  {issue.row ?? '—'}
                </td>
                <td className="px-3 py-3">
                  {issue.column ? (
                    <code className={cn('rounded-md px-2 py-0.5 font-mono text-xs', columnPill)}>
                      {issue.column}
                    </code>
                  ) : (
                    <span className="text-subtle">—</span>
                  )}
                </td>
                <td className="px-6 py-3 text-foreground">{issue.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Màn hẹp: thẻ */}
      <ul className="mt-3 divide-y divide-border md:hidden">
        {shown.map((issue, index) => (
          <li key={index} className="space-y-2 px-5 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <SheetPill sheet={issue.sheet} />
              {issue.row !== null && (
                <span className="font-semibold text-foreground">
                  {t('Dòng {{row}}', { row: issue.row })}
                </span>
              )}
              {issue.column && (
                <code className={cn('rounded-md px-2 py-0.5 font-mono', columnPill)}>
                  {issue.column}
                </code>
              )}
            </div>
            <p className="text-sm text-foreground">{issue.message}</p>
          </li>
        ))}
      </ul>

      {total > issues.length && (
        <p className="border-t border-border px-5 py-3 text-xs text-subtle sm:px-6">
          {t('Đang hiện {{issuesCount}}/{{total}} dòng đầu. Tải tệp danh sách để xem đầy đủ.', {
            issuesCount: issues.length,
            total,
          })}
        </p>
      )}
    </div>
  );
}

function SheetPill({ sheet }: { sheet: IssueSheet }) {
  const { t } = useTranslation();
  const meta = SHEET_META[sheet];
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold',
        meta.pill,
      )}
    >
      {t(meta.label)}
    </span>
  );
}

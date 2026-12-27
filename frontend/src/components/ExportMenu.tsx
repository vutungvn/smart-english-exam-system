import { DropdownMenu } from 'radix-ui';
import { ChevronDown, Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ExportFormat } from '@/api/generated';
import { msg, t, useTranslation, type Msg } from '@/i18n';

const EXPORT_MAX_ROWS = '10.000';

const FORMATS: {
  value: ExportFormat;
  label: string;
  hint: Msg;
  icon: typeof FileText;
}[] = [
  {
    value: 'xlsx',
    label: 'Excel (.xlsx)',
    hint: msg('Mở bằng Excel, có lọc theo cột'),
    icon: FileSpreadsheet,
  },
  {
    value: 'csv',
    label: 'CSV (.csv)',
    hint: msg('Dạng văn bản, nhập vào công cụ khác'),
    icon: FileText,
  },
];

const menuItem =
  'flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 text-sm outline-none select-none data-highlighted:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50';

interface ExportMenuProps {
  /** Chữ trên nút */
  label?: string;
  /** Dòng ghi chú đầu menu */
  note?: string;
  /** Đang tạo tệp: khóa nút, hiện vòng quay */
  exporting?: boolean;
  disabled?: boolean;
  onExport: (format: ExportFormat) => void;
}

/**
 * Nút xuất tệp Excel/CSV theo đúng bộ lọc đang áp dụng (nhật ký kiểm toán, báo cáo, người dùng).
 * Server xuất đồng bộ (D9) và giới hạn số dòng mỗi lần
 */
export function ExportMenu({
  label = t('Xuất tệp'),
  note = t('Theo bộ lọc hiện tại, tối đa {{exportMaxRows}} dòng', {
    exportMaxRows: EXPORT_MAX_ROWS,
  }),
  exporting = false,
  disabled = false,
  onExport,
}: ExportMenuProps) {
  const { t } = useTranslation();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild disabled={disabled || exporting}>
        <Button className="h-11 rounded-xl bg-card px-4 font-semibold text-foreground shadow-card hover:bg-accent">
          {exporting ? <Loader2 className="animate-spin" /> : <Download />}
          {exporting ? t('Đang xuất…') : label}
          <ChevronDown className="-mr-1 opacity-80" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={16}
          className="z-50 w-72 rounded-xl border border-border bg-card p-1.5 shadow-xl shadow-navy/10 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <DropdownMenu.Label className="px-3 pt-1.5 pb-2 text-xs text-muted-foreground">
            {note}
          </DropdownMenu.Label>
          {FORMATS.map(({ value, label, hint, icon: Icon }) => (
            <DropdownMenu.Item
              key={value}
              onSelect={() => onExport(value)}
              className={cn(menuItem, 'text-foreground')}
            >
              <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="block text-xs text-muted-foreground">{t(hint)}</span>
              </span>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

import { DASHBOARD_RANGES } from '@/features/admin/dashboard-meta';
import { SegmentedControl } from '@/features/question-bank/components/FilterControls';
import { cn } from '@/lib/utils';
import { AiContentTab } from '../components/AiContentTab';
import { ContentUsageTab } from '../components/ContentUsageTab';
import { StudentActivityTab } from '../components/StudentActivityTab';
import { useReportFilters } from '../hooks/use-report-filters';
import { REPORT_TABS } from '../report-meta';
import { useTranslation } from '@/i18n';

/**
 * Trang Báo cáo `/admin/reports` (SPRINT-70): hoạt động học viên, mức độ sử dụng đề thi và câu
 * hỏi, hiệu quả nội dung AI; mỗi báo cáo có biểu đồ, bảng chi tiết và nút xuất Excel/CSV.
 * Tab, kỳ xem nằm trên URL; số liệu tính lại từ DB mỗi lần xem (không lưu tạm như dashboard)
 */
export function AdminReportsPage() {
  const { t } = useTranslation();
  const { tab, range, by, setTab, setRange, setBy, arg } = useReportFilters();

  return (
    <div className="space-y-6">
      <title>{t('Báo cáo – Smart English Exam')}</title>
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{t('Báo cáo')}</h1>
          <p className="mt-1.5 text-muted-foreground">
            {t(
              'Số liệu chi tiết về học viên, đề thi, câu hỏi và nội dung AI; xuất ra Excel hoặc CSV theo kỳ và bộ lọc đang xem.',
            )}
          </p>
        </div>
        <SegmentedControl
          label={t('Kỳ báo cáo')}
          value={range}
          onChange={(value) => value && setRange(value)}
          options={DASHBOARD_RANGES.map((item) => ({ value: item.key, label: t(item.label) }))}
          className="flex sm:w-96"
        />
      </header>

      <nav aria-label={t('Loại báo cáo')} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div role="tablist" className="flex w-max gap-1 border-b border-border sm:w-full">
          {REPORT_TABS.map(({ key, label, icon: Icon }) => {
            const active = key === tab;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                id={`report-tab-${key}`}
                aria-selected={active}
                aria-controls="report-panel"
                onClick={() => setTab(key)}
                className={cn(
                  '-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-primary/30',
                  active
                    ? 'border-primary text-brand'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-4" />
                {t(label)}
              </button>
            );
          })}
        </div>
      </nav>

      <p className="text-xs text-muted-foreground">
        {t('Kỳ báo cáo: {{from}} – {{to}} (giờ Việt Nam)', {
          from: formatRange(arg.from),
          to: formatRange(arg.to),
        })}
      </p>

      <div id="report-panel" role="tabpanel" aria-labelledby={`report-tab-${tab}`}>
        {tab === 'students' && <StudentActivityTab arg={arg} by={by} onByChange={setBy} />}
        {tab === 'content' && <ContentUsageTab arg={arg} />}
        {tab === 'ai' && <AiContentTab arg={arg} />}
      </div>
    </div>
  );
}

/** yyyy-MM-dd → dd/MM/yyyy (tách chuỗi, không qua Date để không lệch múi giờ) */
function formatRange(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useBlocker, useSearchParams } from 'react-router';
import { History } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useGetAdminSettingsQuery, type SettingGroup } from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { PageHeader } from '@/components/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { AUDIT_LOGS_PATH } from '@/features/admin-audit-logs/labels';
import { ErrorState } from '@/features/question-bank/components/ListStates';
import { cn } from '@/lib/utils';
import { RecordingSettingsForm } from '../components/RecordingSettingsForm';
import { ScoringSettingsForm } from '../components/ScoringSettingsForm';
import { SETTING_TABS } from '../labels';
import { useTranslation } from '@/i18n';

/** Nhóm có form trên trang này; hạn mức AI nằm ở trang Thống kê AI */
type PageGroup = Exclude<SettingGroup, 'ai'>;

const NO_CHANGES: Record<PageGroup, boolean> = { scoring: false, recording: false };

/**
 * Trang Cấu hình hệ thống `/admin/settings` (SPRINT-69): quy đổi điểm, ghi âm Speaking.
 * Hạn mức AI chuyển sang trang Thống kê AI (SPRINT-71). Các form luôn được gắn vào trang, đổi tab chỉ ẩn/hiện nên không mất phần đang sửa
 */
export function AdminSettingsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = SETTING_TABS.find(({ value }) => value === params.get('tab'))?.value ?? 'scoring';
  // Cấu hình có thể vừa được sửa ở tab khác: mở trang là tải lại
  const { data, error, isLoading, refetch } = useGetAdminSettingsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const settings = data?.data;

  const [dirty, setDirty] = useState(NO_CHANGES);
  const anyDirty = Object.values(dirty).some(Boolean);
  const markDirty = useCallback(
    (group: PageGroup, value: boolean) =>
      setDirty((current) => (current[group] === value ? current : { ...current, [group]: value })),
    [],
  );
  const onScoringDirty = useCallback((value: boolean) => markDirty('scoring', value), [markDirty]);
  const onRecordingDirty = useCallback(
    (value: boolean) => markDirty('recording', value),
    [markDirty],
  );

  // Đóng tab, tải lại trang: trình duyệt hỏi; bấm link trong ứng dụng: hộp thoại bên dưới
  useEffect(() => {
    if (!anyDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [anyDirty]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      anyDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  return (
    <div className="space-y-6">
      <title>{t('Cấu hình hệ thống – Smart English Exam')}</title>
      <PageHeader
        title={t('Cấu hình hệ thống')}
        description={t(
          'Chỉnh tham số vận hành. Lưu là có hiệu lực ngay và được ghi vào nhật ký kiểm toán.',
        )}
        actions={
          <Link
            to={`${AUDIT_LOGS_PATH}?entity=setting`}
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'h-11 rounded-xl bg-card px-4 font-semibold',
            )}
          >
            <History />
            {t('Nhật ký thay đổi')}
          </Link>
        }
      />

      {isLoading ? (
        <SettingsSkeleton />
      ) : !settings ? (
        <section className="surface-card">
          <ErrorState
            message={error ? toApiError(error).message : t('Không tải được dữ liệu')}
            onRetry={() => void refetch()}
          />
        </section>
      ) : (
        <>
          <div
            role="tablist"
            aria-label={t('Nhóm cấu hình')}
            className="flex gap-0.5 overflow-x-auto rounded-2xl bg-card shadow-card p-1.5 sm:gap-1"
          >
            {SETTING_TABS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="tab"
                id={`settings-tab-${value}`}
                aria-selected={tab === value}
                aria-controls={`settings-panel-${value}`}
                onClick={() => setParams({ tab: value }, { replace: true })}
                className={cn(
                  'flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-primary/30 sm:flex-none sm:gap-2 sm:px-4 sm:text-sm',
                  tab === value
                    ? 'bg-primary text-white'
                    : 'text-muted-foreground hover:bg-surface-low hover:text-foreground',
                )}
              >
                <Icon className="hidden size-4 sm:block" />
                {t(label)}
                {dirty[value] && (
                  <span
                    className="size-1.5 rounded-full bg-warning"
                    title={t('Có thay đổi chưa lưu')}
                  />
                )}
              </button>
            ))}
          </div>

          {SETTING_TABS.map(({ value }) => (
            <div
              key={value}
              role="tabpanel"
              id={`settings-panel-${value}`}
              aria-labelledby={`settings-tab-${value}`}
              hidden={tab !== value}
            >
              {value === 'scoring' && (
                <ScoringSettingsForm
                  settings={settings}
                  active={tab === 'scoring'}
                  onDirtyChange={onScoringDirty}
                />
              )}
              {value === 'recording' && (
                <RecordingSettingsForm settings={settings} onDirtyChange={onRecordingDirty} />
              )}
            </div>
          ))}
        </>
      )}

      <AppDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title={t('Rời trang khi chưa lưu?')}
        description={t('Thay đổi cấu hình chưa lưu sẽ mất.')}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              className="h-11 rounded-xl px-4"
              onClick={() => blocker.reset?.()}
            >
              {t('Ở lại')}
            </Button>
            <Button
              type="button"
              className="h-11 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
              onClick={() => blocker.proceed?.()}
            >
              {t('Rời trang')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          {t('Nhóm chưa lưu: {{value}}.', {
            value: SETTING_TABS.filter(({ value }) => dirty[value])
              .map(({ label }) => t(label))
              .join(', '),
          })}
        </p>
      </AppDialog>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <div className="h-13 animate-pulse rounded-2xl bg-border/60" />
      <div className="h-96 animate-pulse rounded-3xl bg-border/60" />
    </div>
  );
}

import type { TeacherApplicationStatus } from '@/api/generated';
import { APPLICATION_STATUS_META } from '@/features/teacher-application/labels';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/i18n';

/** Trạng thái hồ sơ (khác trạng thái tài khoản); cùng màu với trang hồ sơ của giáo viên */
export function ApplicationStatusBadge({ status }: { status: TeacherApplicationStatus }) {
  const { t } = useTranslation();
  const meta = APPLICATION_STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        meta.pill,
      )}
    >
      {t(meta.label)}
    </span>
  );
}

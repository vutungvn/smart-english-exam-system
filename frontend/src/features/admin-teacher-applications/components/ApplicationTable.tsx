import { Link, useNavigate } from 'react-router';
import { ChevronRight, Paperclip } from 'lucide-react';
import type { AdminTeacherApplicationListItem, TeacherApplicationQueue } from '@/api/generated';
import { UserAvatar } from '@/components/UserAvatar';
import { StatusBadge } from '@/features/admin-users/components/UserBadges';
import { formatDateTime } from '@/features/profile/format';
import { cn } from '@/lib/utils';
import { applicationPath } from '../labels';
import { ApplicationStatusBadge } from './ApplicationStatusBadge';
import { useTranslation } from '@/i18n';

interface ApplicationTableProps {
  applications: AdminTeacherApplicationListItem[];
  queue: TeacherApplicationQueue;
  /** Đang tải trang mới: làm mờ danh sách cũ thay vì nháy về khung xương */
  fetching: boolean;
}

function Files({ count }: { count: number }) {
  const { t } = useTranslation();
  return count > 0 ? (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <Paperclip className="size-3.5" />
      {t('{{total}} tệp', { total: count })}
    </span>
  ) : (
    <span className="text-subtle italic">{t('Không có')}</span>
  );
}

/** Màn từ md: bảng; màn hẹp hơn: danh sách thẻ. Bấm một hồ sơ để mở trang duyệt */
export function ApplicationTable({ applications, queue, fetching }: ApplicationTableProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reviewed = queue === 'REVIEWED';

  return (
    <div aria-busy={fetching} className={cn('transition-opacity', fetching && 'opacity-60')}>
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full min-w-200 text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-low text-xs font-semibold whitespace-nowrap text-muted-foreground">
              <th scope="col" className="py-3 pr-4 pl-5">
                {t('Giáo viên')}
              </th>
              <th scope="col" className="px-4 py-3">
                {t('Đơn vị · Chuyên môn')}
              </th>
              <th scope="col" className="px-4 py-3">
                {t('Minh chứng')}
              </th>
              <th scope="col" className="px-4 py-3">
                {reviewed ? t('Kết quả') : t('Tài khoản')}
              </th>
              <th scope="col" className="px-4 py-3">
                {reviewed ? t('Ngày xét') : t('Ngày gửi')}
              </th>
              <th scope="col" className="w-12 py-3 pr-5 pl-2">
                <span className="sr-only">{t('Mở')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {applications.map((application) => (
              <tr
                key={application.id}
                onClick={() => void navigate(applicationPath(application.id))}
                className="cursor-pointer transition-colors hover:bg-surface-low"
              >
                <td className="max-w-xs py-3.5 pr-4 pl-5">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      fullName={application.teacher.fullName}
                      avatarUrl={application.teacher.avatarUrl}
                      className="size-10 text-sm"
                    />
                    <div className="min-w-0">
                      {/* Link thật cho bàn phím và trình đọc màn hình; cả hàng bấm được cho chuột */}
                      <Link
                        to={applicationPath(application.id)}
                        onClick={(event) => event.stopPropagation()}
                        className="block truncate font-semibold text-foreground outline-none hover:text-brand focus-visible:underline"
                      >
                        {application.teacher.fullName}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {application.teacher.email}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="max-w-64 px-4 py-3.5">
                  <p className="truncate font-medium text-foreground">{application.organization}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {application.specialization}
                  </p>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <Files count={application.fileCount} />
                </td>
                <td className="px-4 py-3.5">
                  {reviewed ? (
                    <ApplicationStatusBadge status={application.status} />
                  ) : (
                    <StatusBadge status={application.teacher.status} />
                  )}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-muted-foreground tabular-nums">
                  {formatDateTime(
                    reviewed && application.reviewedAt
                      ? application.reviewedAt
                      : application.submittedAt,
                  )}
                </td>
                <td className="py-3 pr-5 pl-2 text-right">
                  <ChevronRight className="ml-auto size-4 text-subtle" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {applications.map((application) => (
          <li key={application.id} className="relative flex items-start gap-3 px-4 py-4">
            <UserAvatar
              fullName={application.teacher.fullName}
              avatarUrl={application.teacher.avatarUrl}
              className="size-11 text-sm"
            />
            <div className="min-w-0 flex-1">
              {/* after:absolute: cả thẻ bấm được */}
              <Link
                to={applicationPath(application.id)}
                className="block truncate font-semibold text-foreground outline-none after:absolute after:inset-0 focus-visible:underline"
              >
                {application.teacher.fullName}
              </Link>
              <p className="truncate text-xs text-muted-foreground">{application.teacher.email}</p>
              <p className="mt-1.5 truncate text-sm text-foreground">
                {application.organization} · {application.specialization}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {reviewed ? (
                  <ApplicationStatusBadge status={application.status} />
                ) : (
                  <StatusBadge status={application.teacher.status} />
                )}
                <span className="text-xs">
                  <Files count={application.fileCount} />
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                {reviewed && application.reviewedAt
                  ? t('Xét lúc {{reviewedAt}}', {
                      reviewedAt: formatDateTime(application.reviewedAt),
                    })
                  : t('Gửi lúc {{submittedAt}}', {
                      submittedAt: formatDateTime(application.submittedAt),
                    })}
              </p>
            </div>
            <ChevronRight className="mt-3 size-4 shrink-0 text-subtle" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ApplicationTableSkeleton({ rows }: { rows: number }) {
  return (
    <div aria-hidden className="divide-y divide-border">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-5 py-4">
          <div className="size-10 shrink-0 animate-pulse rounded-full bg-border/60" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-1/3 animate-pulse rounded bg-border/60" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-border/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query';
import {
  CircleCheck,
  CircleX,
  FileSearch,
  FileText,
  History,
  Mail,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useGetTeacherApplicationQuery, type AdminTeacherApplicationDetail } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { UserAvatar } from '@/components/UserAvatar';
import { entityLogsPath, userPath } from '@/features/admin-audit-logs/labels';
import { StatusBadge } from '@/features/admin-users/components/UserBadges';
import { SectionCard } from '@/features/profile/components/SectionCard';
import { formatDateTime } from '@/features/profile/format';
import {
  EmptyState,
  ErrorState,
  SuccessBanner,
} from '@/features/question-bank/components/ListStates';
import { ApplicationDetails } from '@/features/teacher-application/components/ApplicationDetails';
import { ApplicationHistory } from '@/features/teacher-application/components/ApplicationHistory';
import { cn } from '@/lib/utils';
import { ApplicationStatusBadge } from '../components/ApplicationStatusBadge';
import { ApproveDialog, RejectDialog } from '../components/ReviewDialogs';
import { APPLICATIONS_PATH } from '../labels';
import { useTranslation } from '@/i18n';

const outlineButton = 'h-11 rounded-xl bg-card px-4 font-semibold';

// Trang duyệt một hồ sơ `/admin/teacher-applications/:id`
export function AdminTeacherApplicationDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  // Luôn tải lại khi mở trang: URL ký của tệp minh chứng chỉ có hạn khoảng 30 phút
  const { data, error, isLoading, isFetching, refetch } = useGetTeacherApplicationQuery(
    id ?? skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const application = data?.data;
  const [dialog, setDialog] = useState<'approve' | 'reject' | null>(null);
  const [flash, setFlash] = useState<string>();
  const [warning, setWarning] = useState<string>();

  const breadcrumbs = [
    { label: t('Duyệt giáo viên'), to: APPLICATIONS_PATH },
    { label: application?.teacher.fullName ?? t('Chi tiết') },
  ];

  if (isLoading) return <DetailSkeleton />;

  if (!application) {
    const apiError = error ? toApiError(error) : undefined;
    return (
      <div className="space-y-6">
        <title>{t('Duyệt giáo viên – Smart English Exam')}</title>
        <PageHeader
          breadcrumbs={breadcrumbs}
          title={t('Hồ sơ giáo viên')}
          description={t('Nội dung hồ sơ và kết quả xét duyệt')}
        />
        <section className="surface-card">
          {apiError?.code === 'TEACHER_APPLICATION_NOT_FOUND' ? (
            <EmptyState
              icon={FileSearch}
              title={t('Không tìm thấy hồ sơ')}
              description={t('Hồ sơ không tồn tại hoặc đường dẫn không đúng.')}
            >
              <ButtonLink to={APPLICATIONS_PATH} className="h-11 w-auto px-5">
                {t('Về danh sách hồ sơ')}
              </ButtonLink>
            </EmptyState>
          ) : (
            <ErrorState
              message={apiError?.message ?? t('Không tải được dữ liệu')}
              onRetry={() => void refetch()}
            />
          )}
        </section>
      </div>
    );
  }

  const { teacher } = application;
  const closeDialog = () => setDialog(null);
  const done = (message: string) => {
    setDialog(null);
    setWarning(undefined);
    setFlash(message);
  };
  // Đã được xét ở tab khác hoặc bởi admin khác: tải lại để thấy kết quả thật
  const stale = (message: string) => {
    setDialog(null);
    setFlash(undefined);
    setWarning(t('{{message}}. Trang đã được tải lại để hiện kết quả mới nhất.', { message }));
    void refetch();
  };

  return (
    <div className="space-y-6">
      <title>
        {t('{{fullName}} – Duyệt giáo viên – Smart English Exam', { fullName: teacher.fullName })}
      </title>
      <PageHeader
        breadcrumbs={breadcrumbs}
        backTo={{ label: t('Danh sách hồ sơ'), to: APPLICATIONS_PATH }}
        title={t('Hồ sơ giáo viên')}
        description={t('Kiểm tra thông tin và minh chứng trước khi duyệt hoặc từ chối')}
        actions={
          <Link
            to={entityLogsPath('teacher_application', application.id)}
            className={cn(buttonVariants({ variant: 'outline' }), outlineButton)}
          >
            <History />
            {t('Nhật ký thao tác')}
          </Link>
        }
      />

      {flash && <SuccessBanner message={flash} onClose={() => setFlash(undefined)} />}
      {warning && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-medium text-on-warning-soft"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p className="flex-1">{warning}</p>
        </div>
      )}

      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <UserAvatar
              fullName={teacher.fullName}
              avatarUrl={teacher.avatarUrl}
              className="size-16 text-xl sm:size-20 sm:text-2xl"
            />
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold text-foreground sm:text-2xl">
                {teacher.fullName}
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="size-4 shrink-0" />
                <span className="truncate">{teacher.email}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <ApplicationStatusBadge status={application.status} />
                <StatusBadge status={teacher.status} />
              </div>
            </div>
          </div>

          {application.reviewable && (
            <div className="grid grid-cols-2 gap-3 sm:flex sm:shrink-0">
              <Button
                variant="outline"
                className={`${outlineButton} border-destructive/30 text-destructive hover:bg-danger-soft hover:text-destructive`}
                disabled={isFetching}
                onClick={() => setDialog('reject')}
              >
                <CircleX />
                {t('Từ chối')}
              </Button>
              <Button
                className="h-11 rounded-xl px-4"
                disabled={isFetching}
                onClick={() => setDialog('approve')}
              >
                <CircleCheck />
                {t('Duyệt')}
              </Button>
            </div>
          )}
        </div>

        <ReviewResult application={application} />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <SectionCard icon={FileText} title={t('Nội dung hồ sơ')} className="lg:col-span-7">
          <div className="flex flex-col gap-3">
            <ApplicationDetails application={application} />
            {application.credentialFiles.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {t('Liên kết xem tệp có hiệu lực khoảng 30 phút. Không mở được thì tải lại trang.')}
              </p>
            )}
          </div>
        </SectionCard>

        <div className="space-y-6 lg:col-span-5">
          <SectionCard
            icon={UserRound}
            title={t('Tài khoản')}
            action={
              <Link
                to={userPath(teacher.id)}
                className="text-sm font-semibold text-primary hover:text-brand"
              >
                {t('Xem tài khoản')}
              </Link>
            }
          >
            <dl className="-my-3 divide-y divide-border">
              <InfoRow label={t('Ngày đăng ký')}>{formatDateTime(teacher.createdAt)}</InfoRow>
              <InfoRow label={t('Xác minh email')}>
                {teacher.emailVerifiedAt ? (
                  formatDateTime(teacher.emailVerifiedAt)
                ) : (
                  <span className="text-on-warning-soft">{t('Chưa xác minh')}</span>
                )}
              </InfoRow>
              <InfoRow label={t('Trạng thái')}>
                <StatusBadge status={teacher.status} />
              </InfoRow>
            </dl>
          </SectionCard>

          {application.otherApplications.length > 0 && (
            <section className="surface-card p-6">
              <ApplicationHistory
                title={t('Các lần gửi khác')}
                applications={application.otherApplications}
              />
            </section>
          )}
        </div>
      </div>

      <ApproveDialog
        application={dialog === 'approve' ? application : null}
        onClose={closeDialog}
        onDone={done}
        onStale={stale}
      />
      <RejectDialog
        application={dialog === 'reject' ? application : null}
        onClose={closeDialog}
        onDone={done}
        onStale={stale}
      />
    </div>
  );
}

/** Kết quả đã xét, hoặc lý do chưa xét được (giáo viên chưa xác minh email) */
function ReviewResult({ application }: { application: AdminTeacherApplicationDetail }) {
  const { t } = useTranslation();
  const reviewedBy = application.reviewer
    ? ` ${t('bởi {{fullName}}', { fullName: application.reviewer.fullName })}`
    : '';
  const reviewedAt = application.reviewedAt
    ? ` ${t('lúc {{reviewedAt}}', { reviewedAt: formatDateTime(application.reviewedAt) })}`
    : '';

  if (application.status === 'APPROVED') {
    return (
      <div
        role="status"
        className="mt-5 flex items-start gap-3 rounded-2xl bg-success-soft px-4 py-3 text-sm text-success"
      >
        <CircleCheck className="mt-0.5 size-4 shrink-0" />
        <p>
          <span className="font-semibold">{t('Đã duyệt{{reviewedBy}}', { reviewedBy })}</span>
          {t('{{reviewedAt}}. Giáo viên đã dùng được khu giáo viên.', { reviewedAt })}
        </p>
      </div>
    );
  }

  if (application.status === 'REJECTED') {
    return (
      <div
        role="status"
        className="mt-5 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-on-danger-soft"
      >
        <p className="flex items-center gap-2 font-semibold">
          <CircleX className="size-4 shrink-0" />
          {t('Đã từ chối{{reviewedBy}}{{reviewedAt}}', { reviewedBy, reviewedAt })}
        </p>
        {application.rejectReason && (
          <p className="mt-1.5 break-words whitespace-pre-line">{application.rejectReason}</p>
        )}
      </div>
    );
  }

  if (!application.reviewable) {
    return (
      <div
        role="status"
        className="mt-5 flex items-start gap-3 rounded-2xl bg-warning-soft px-4 py-3 text-sm text-on-warning-soft"
      >
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        <p>
          {t(
            'Giáo viên chưa xác minh email nên chưa xét duyệt được. Hồ sơ vào hàng chờ khi giáo viên xác minh xong.',
          )}
        </p>
      </div>
    );
  }

  return null;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground sm:text-right">{children}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <div className="h-16 w-1/3 animate-pulse rounded-xl bg-border/60" />
      <div className="h-32 animate-pulse rounded-3xl bg-border/60" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-3xl bg-border/60 lg:col-span-7" />
        <div className="h-80 animate-pulse rounded-3xl bg-border/60 lg:col-span-5" />
      </div>
    </div>
  );
}

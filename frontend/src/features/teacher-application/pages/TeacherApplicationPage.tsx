import { useState } from 'react';
import { Navigate } from 'react-router';
import {
  ArrowRight,
  CircleCheck,
  CircleX,
  LoaderCircle,
  LogOut,
  RefreshCw,
  Send,
  TriangleAlert,
} from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useListMyApplicationsQuery,
  useRefreshMutation,
  type MyTeacherApplication,
} from '@/api/generated';
import { FormAlert } from '@/components/form/FormAlert';
import { SubmitButton } from '@/components/form/SubmitButton';
import { Button } from '@/components/ui/button';
import { AuthCard } from '@/features/auth/components/AuthCard';
import { AuthHeader } from '@/features/auth/components/AuthHeader';
import { getUserHomePath } from '@/features/auth/home-path';
import { useLogout } from '@/features/auth/hooks/use-logout';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { selectCurrentUser, sessionCleared, sessionReceived } from '@/store/slice/auth-slice';
import { ApplicationDetails } from '../components/ApplicationDetails';
import { ApplicationHistory } from '../components/ApplicationHistory';
import { ResubmitForm } from '../components/ResubmitForm';
import { APPLICATION_STATUS_META } from '../labels';
import { useTranslation } from '@/i18n';

/**
 * Trang duy nhất giáo viên chưa được duyệt vào được (RequireAuth đưa mọi đường dẫn khác về đây).
 * Đã được duyệt (phiên đầy đủ) hoặc vai trò khác thì về trang chủ của mình
 */
export function TeacherApplicationPage() {
  const { t } = useTranslation();
  const user = useAppSelector(selectCurrentUser);
  const { logout, isLoggingOut } = useLogout();

  if (!user) return null; // RequireAuth đã chặn trường hợp chưa đăng nhập
  if (!user.pendingApproval) return <Navigate to={getUserHomePath(user)} replace />;

  return (
    <>
      <AuthHeader
        compact
        badge={t('Hồ sơ giáo viên')}
        title={t('Trạng thái hồ sơ')}
        description={
          <>
            {t('Xin chào')} <span className="font-semibold text-foreground">{user.fullName}</span>
          </>
        }
      />

      <AuthCard className="flex flex-col gap-5 not-tall:py-4 tiny:px-5">
        <ApplicationContent />
      </AuthCard>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground tall:mt-6">
        <span className="max-w-full truncate">
          {t('Đang đăng nhập: {{email}}', { email: user.email })}
        </span>
        <Button
          variant="link"
          size="sm"
          disabled={isLoggingOut}
          onClick={() => void logout()}
          className="font-bold"
        >
          <LogOut />
          {t('Đăng xuất')}
        </Button>
      </div>
    </>
  );
}

function ApplicationContent() {
  const { t } = useTranslation();
  // Luôn tải lại khi mở trang: kết quả duyệt và URL ký của tệp (hạn ~30 phút) phải mới
  const { data, error, isLoading, isFetching, refetch } = useListMyApplicationsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; message: string } | null>(
    null,
  );

  if (isLoading) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-8 text-muted-foreground">
        <LoaderCircle className="size-6 animate-spin text-primary" />
        <span className="text-sm">{t('Đang tải hồ sơ...')}</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-destructive">
          <CircleX className="size-6" />
        </span>
        <p className="text-sm text-muted-foreground">
          {error ? toApiError(error).message : t('Không tải được hồ sơ')}
        </p>
        <Button variant="outline" size="lg" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCw className={cn(isFetching && 'animate-spin')} />
          {t('Thử lại')}
        </Button>
      </div>
    );
  }

  const [current, ...previous] = data.data;

  // Mỗi giáo viên đăng ký đều có ít nhất một hồ sơ; không có thì chỉ có thể do dữ liệu lỗi
  if (!current) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {t('Không tìm thấy hồ sơ của bạn. Vui lòng liên hệ quản trị viên để được hỗ trợ.')}
      </p>
    );
  }

  // Chỉ gửi lại được khi lần gần nhất bị từ chối; tải lại thấy trạng thái khác thì đóng form
  if (editing && current.status === 'REJECTED') {
    return (
      <ResubmitForm
        rejected={current}
        onCancel={() => setEditing(false)}
        onDone={() => {
          setEditing(false);
          setNotice({
            tone: 'success',
            message: t('Đã gửi lại hồ sơ. Quản trị viên sẽ xét lại và báo kết quả qua email.'),
          });
        }}
        onStale={(message) => {
          setEditing(false);
          setNotice({ tone: 'warning', message });
          void refetch();
        }}
      />
    );
  }

  return (
    <>
      {notice && (
        <div
          role="status"
          className={cn(
            'flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm',
            notice.tone === 'success'
              ? 'bg-success-soft text-success'
              : 'bg-warning-soft text-on-warning-soft',
          )}
        >
          {notice.tone === 'success' ? (
            <CircleCheck className="mt-0.5 size-4 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          )}
          <p className="flex-1">{notice.message}</p>
        </div>
      )}

      <CurrentStatus
        application={current}
        onResubmit={() => {
          setNotice(null);
          setEditing(true);
        }}
      />
      <ApplicationDetails application={current} />

      {current.credentialFiles.length > 0 && (
        <p className="-mt-2 text-[11px] text-muted-foreground">
          {t('Liên kết xem tệp có hiệu lực khoảng 30 phút. Không mở được thì bấm Tải lại.')}
        </p>
      )}

      <ApplicationHistory applications={previous} />

      <Button
        variant="outline"
        size="lg"
        disabled={isFetching}
        onClick={() => void refetch()}
        className="h-11 rounded-xl"
      >
        <RefreshCw className={cn(isFetching && 'animate-spin')} />
        {t('Tải lại')}
      </Button>
    </>
  );
}

function CurrentStatus({
  application,
  onResubmit,
}: {
  application: MyTeacherApplication;
  onResubmit: () => void;
}) {
  const { t } = useTranslation();
  const meta = APPLICATION_STATUS_META[application.status];
  const Icon = meta.icon;

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span
        className={cn(
          'flex size-14 items-center justify-center rounded-full ring-8 [&_svg]:size-6',
          meta.iconClass,
        )}
      >
        <Icon />
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-lg font-bold tracking-tight">{t(meta.title)}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{t(meta.description)}</p>
      </div>

      {application.status === 'REJECTED' && application.rejectReason && (
        <div className="w-full rounded-xl border border-destructive/20 bg-danger-soft px-4 py-3 text-left">
          <p className="text-[11px] font-bold tracking-wider text-on-danger-soft uppercase">
            {t('Lý do từ chối')}
          </p>
          <p className="mt-1 text-sm break-words whitespace-pre-line text-on-danger-soft">
            {application.rejectReason}
          </p>
        </div>
      )}

      {application.status === 'REJECTED' && (
        <SubmitButton type="button" onClick={onResubmit}>
          {t('Gửi lại hồ sơ')}
          <Send />
        </SubmitButton>
      )}

      {application.status === 'APPROVED' && <EnterTeacherArea />}
    </div>
  );
}

/**
 * Hồ sơ vừa được duyệt nhưng access token đang giữ vẫn là phiên hạn chế: làm mới phiên để lấy token
 * đầy đủ. Phiên mới có pendingApproval = false nên trang tự chuyển vào khu giáo viên
 */
function EnterTeacherArea() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [refresh, { isLoading }] = useRefreshMutation();
  const [message, setMessage] = useState<string | null>(null);

  const enter = async () => {
    setMessage(null);
    try {
      const { data } = await refresh().unwrap();
      dispatch(sessionReceived(data));
    } catch (error) {
      const apiError = toApiError(error);
      // Phiên đã hết hạn hoặc bị thu hồi: về trang Đăng nhập, đăng nhập lại là vào thẳng khu giáo viên
      if (apiError.status === 401) dispatch(sessionCleared());
      else setMessage(apiError.message);
    }
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {message && <FormAlert message={message} onClose={() => setMessage(null)} />}
      <SubmitButton type="button" loading={isLoading} onClick={() => void enter()}>
        {t('Vào khu giáo viên')}
        <ArrowRight className="transition-transform group-hover/button:translate-x-1" />
      </SubmitButton>
    </div>
  );
}

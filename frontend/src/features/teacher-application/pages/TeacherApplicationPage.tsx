import { useState } from 'react';
import { Navigate } from 'react-router';
import { ArrowRight, CircleX, LoaderCircle, LogOut, RefreshCw } from 'lucide-react';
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
import { APPLICATION_STATUS_META } from '../labels';

/**
 * Trang duy nhất giáo viên chưa được duyệt vào được (RequireAuth đưa mọi đường dẫn khác về đây).
 * Đã được duyệt (phiên đầy đủ) hoặc vai trò khác thì về trang chủ của mình
 */
export function TeacherApplicationPage() {
  const user = useAppSelector(selectCurrentUser);
  const { logout, isLoggingOut } = useLogout();

  if (!user) return null; // RequireAuth đã chặn trường hợp chưa đăng nhập
  if (!user.pendingApproval) return <Navigate to={getUserHomePath(user)} replace />;

  return (
    <>
      <AuthHeader
        compact
        badge="Hồ sơ giáo viên"
        title="Trạng thái hồ sơ"
        description={
          <>
            Xin chào <span className="font-semibold text-foreground">{user.fullName}</span>
          </>
        }
      />

      <AuthCard className="flex flex-col gap-5 not-tall:py-4 tiny:px-5">
        <ApplicationContent />
      </AuthCard>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm text-slate-600 tall:mt-6">
        <span className="max-w-full truncate">Đang đăng nhập: {user.email}</span>
        <Button
          variant="link"
          size="sm"
          disabled={isLoggingOut}
          onClick={() => void logout()}
          className="font-bold"
        >
          <LogOut />
          Đăng xuất
        </Button>
      </div>
    </>
  );
}

function ApplicationContent() {
  // Luôn tải lại khi mở trang: kết quả duyệt và URL ký của tệp (hạn ~30 phút) phải mới
  const { data, error, isLoading, isFetching, refetch } = useListMyApplicationsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });

  if (isLoading) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-8 text-muted-foreground">
        <LoaderCircle className="size-6 animate-spin text-primary" />
        <span className="text-sm">Đang tải hồ sơ...</span>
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
          {error ? toApiError(error).message : 'Không tải được hồ sơ'}
        </p>
        <Button variant="outline" size="lg" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCw className={cn(isFetching && 'animate-spin')} />
          Thử lại
        </Button>
      </div>
    );
  }

  const [current, ...previous] = data.data;

  // Mỗi giáo viên đăng ký đều có ít nhất một hồ sơ; không có thì chỉ có thể do dữ liệu lỗi
  if (!current) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Không tìm thấy hồ sơ của bạn. Vui lòng liên hệ quản trị viên để được hỗ trợ.
      </p>
    );
  }

  return (
    <>
      <CurrentStatus application={current} />
      <ApplicationDetails application={current} />

      {current.credentialFiles.length > 0 && (
        <p className="-mt-2 text-[11px] text-muted-foreground">
          Liên kết xem tệp có hiệu lực khoảng 30 phút. Không mở được thì bấm Tải lại.
        </p>
      )}

      <ApplicationHistory applications={previous} />

      <Button
        variant="outline"
        size="lg"
        disabled={isFetching}
        onClick={() => void refetch()}
        className="h-10 rounded-xl"
      >
        <RefreshCw className={cn(isFetching && 'animate-spin')} />
        Tải lại
      </Button>
    </>
  );
}

function CurrentStatus({ application }: { application: MyTeacherApplication }) {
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
        <h2 className="text-lg font-bold tracking-tight">{meta.title}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{meta.description}</p>
      </div>

      {application.status === 'REJECTED' && application.rejectReason && (
        <div className="w-full rounded-xl border border-destructive/20 bg-danger-soft px-4 py-3 text-left">
          <p className="text-[11px] font-bold tracking-wider text-on-danger-soft uppercase">
            Lý do từ chối
          </p>
          <p className="mt-1 text-sm break-words whitespace-pre-line text-on-danger-soft">
            {application.rejectReason}
          </p>
        </div>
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
        Vào khu giáo viên
        <ArrowRight className="transition-transform group-hover/button:translate-x-1" />
      </SubmitButton>
    </div>
  );
}

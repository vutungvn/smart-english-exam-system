import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { ArrowLeft, ExternalLink, MailCheck, PencilLine, RotateCw } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useResendVerificationMutation } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ResultCard } from '../components/ResultCard';
import { RESEND_COOLDOWN_SECONDS, useCooldown } from '../hooks/use-cooldown';
import { getMailbox, MAIL_SUBJECTS } from '../mailbox';
import { useTranslation } from '@/i18n';

interface CheckEmailState {
  email?: string;
  justSent?: boolean;
  /** Đến từ form đăng ký giáo viên */
  role?: 'teacher';
}

export function CheckEmailPage() {
  const state = useLocation().state as CheckEmailState | null;
  // Vào thẳng URL (không qua Đăng ký/Đăng nhập) thì không biết email nào → về Đăng ký
  if (!state?.email) return <Navigate to="/register" replace />;
  return (
    <CheckEmailView
      email={state.email}
      justSent={state.justSent ?? false}
      teacher={state.role === 'teacher'}
    />
  );
}

function CheckEmailView({
  email,
  justSent,
  teacher,
}: {
  email: string;
  justSent: boolean;
  teacher: boolean;
}) {
  const { t } = useTranslation();
  // Vừa đăng ký xong thì email vừa được gửi → chờ hết đếm ngược mới cho gửi lại
  const cooldown = useCooldown(justSent ? RESEND_COOLDOWN_SECONDS : 0);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [resendVerification, { isLoading: resending }] = useResendVerificationMutation();
  const mailbox = getMailbox(email, MAIL_SUBJECTS.verifyEmail);

  // Backend luôn trả thành công (không lộ email nào đã đăng ký); chỉ báo lỗi khi vượt 3 lần / 15 phút
  const handleResend = async () => {
    setNotice(null);
    try {
      await resendVerification({ email }).unwrap();
      cooldown.start(RESEND_COOLDOWN_SECONDS);
      setNotice({
        tone: 'success',
        text: t('Đã gửi lại email xác minh, hãy kiểm tra hộp thư (cả mục Spam).'),
      });
    } catch (error) {
      setNotice({ tone: 'error', text: toApiError(error).message });
    }
  };

  return (
    <ResultCard
      tone="info"
      icon={<MailCheck />}
      title={t('Kiểm tra hộp thư của bạn')}
      description={
        <>
          <p>{t('Liên kết xác minh được gửi tới địa chỉ')}</p>
          <p className="my-2 rounded-lg bg-secondary px-2.5 py-1 font-semibold break-all text-brand">
            {email}
          </p>
          <p className="text-[13px] text-subtle">
            {t('Mở thư')} <b>“{MAIL_SUBJECTS.verifyEmail}”</b> {t('và nhấn')}{' '}
            <b>{t('Xác minh email')}</b>{' '}
            {t(
              'để kích hoạt tài khoản. Liên kết có hiệu lực trong 24 giờ. Không thấy thư? Hãy xem thêm mục',
            )}{' '}
            <b>Spam</b> {t('hoặc')} <b>{t('Quảng cáo')}</b>.
          </p>
          {teacher && (
            <p className="mt-2 text-[13px] text-subtle">
              {t('Sau khi xác minh, hồ sơ giáo viên được gửi tới quản trị viên để phê duyệt.')}
            </p>
          )}
        </>
      }
    >
      {mailbox && (
        <ButtonLink to={mailbox.url} target="_blank" rel="noreferrer">
          <ExternalLink />
          {t('Mở {{name}}', { name: mailbox.name })}
        </ButtonLink>
      )}

      <div className="flex flex-col gap-1 rounded-xl bg-secondary p-3">
        <p className="text-[11px] font-semibold text-muted-foreground">
          {t('Chưa nhận được email?')}
        </p>
        <Button
          type="button"
          variant="ghost"
          className="text-brand"
          disabled={cooldown.remaining > 0 || resending}
          onClick={() => void handleResend()}
        >
          <RotateCw className={cn(resending && 'animate-spin')} />
          {resending
            ? t('Đang gửi...')
            : cooldown.remaining > 0
              ? t('Gửi lại sau {{remaining}}s', { remaining: cooldown.remaining })
              : t('Gửi lại email xác minh')}
        </Button>
      </div>

      {notice && (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'text-xs font-medium',
            notice.tone === 'error' ? 'text-destructive' : 'text-success',
          )}
        >
          {notice.text}
        </p>
      )}

      <div className="flex items-center justify-between border-t pt-3 text-[11px] font-semibold text-muted-foreground">
        <Link
          to={teacher ? '/register?role=teacher' : '/register'}
          className="flex items-center gap-1 hover:text-brand"
        >
          <PencilLine className="size-3" />
          {t('Đổi email khác')}
        </Link>
        <Link to="/login" className="flex items-center gap-1 hover:text-brand">
          <ArrowLeft className="size-3" />
          {t('Quay lại đăng nhập')}
        </Link>
      </div>
    </ResultCard>
  );
}

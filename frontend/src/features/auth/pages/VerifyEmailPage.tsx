import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowRight, Check, CircleX, Hourglass, LoaderCircle } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useVerifyEmailMutation, type UserStatus } from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { ResultCard } from '../components/ResultCard';
import { useTranslation } from '@/i18n';

type VerifyState =
  | { status: 'verifying' }
  | { status: 'success'; account: UserStatus }
  | { status: 'error'; message: string };

// Token trong liên kết xác minh: 43 ký tự base64url (khớp VerifyEmailDto ở backend)
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

// Mở từ liên kết trong email xác minh: /verify-email?token=...
export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');

  if (!token || !TOKEN_PATTERN.test(token)) return <VerifyFailed />;
  return <VerifyWithToken token={token} />;
}

function VerifyWithToken({ token }: { token: string }) {
  const { t } = useTranslation();
  const [verifyEmail] = useVerifyEmailMutation();
  const [state, setState] = useState<VerifyState>({ status: 'verifying' });
  // Token chỉ dùng được một lần: StrictMode chạy effect 2 lần sẽ làm lần thứ hai báo lỗi
  // dù lần đầu đã thành công, nên chỉ gửi đúng một request cho mỗi lần mở trang
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    verifyEmail({ token })
      .unwrap()
      .then(({ data }) => setState({ status: 'success', account: data.status }))
      .catch((error: unknown) => setState({ status: 'error', message: toApiError(error).message }));
  }, [token, verifyEmail]);

  if (state.status === 'verifying') {
    return (
      <ResultCard
        tone="info"
        icon={<LoaderCircle className="animate-spin" />}
        title={t('Đang xác minh email...')}
        description={t('Vui lòng chờ trong giây lát.')}
      />
    );
  }

  if (state.status === 'error') return <VerifyFailed message={state.message} />;

  // Giáo viên: email đã xác minh, hồ sơ còn chờ admin duyệt; đăng nhập để theo dõi trạng thái hồ sơ
  if (state.account === 'PENDING_APPROVAL') {
    return (
      <ResultCard
        tone="success"
        icon={<Hourglass />}
        title={t('Email đã được xác minh')}
        description={t(
          'Hồ sơ giáo viên của bạn đang chờ quản trị viên phê duyệt. Bạn sẽ nhận được email khi có kết quả, hoặc đăng nhập để theo dõi trạng thái hồ sơ.',
        )}
      >
        <ButtonLink to="/login">
          {t('Đăng nhập để xem hồ sơ')} <ArrowRight />
        </ButtonLink>
      </ResultCard>
    );
  }

  return (
    <ResultCard
      tone="success"
      icon={<Check />}
      title={t('Xác thực thành công!')}
      description={t('Tài khoản của bạn đã được kích hoạt. Đăng nhập để bắt đầu luyện thi TOEIC.')}
    >
      <ButtonLink to="/login">
        {t('Đến trang Đăng nhập')} <ArrowRight />
      </ButtonLink>
    </ResultCard>
  );
}

function VerifyFailed({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <ResultCard
      tone="error"
      icon={<CircleX />}
      title={t('Không thể xác minh email')}
      description={
        <>
          {t(
            '{{message}} Hãy đăng nhập bằng email đã đăng ký, hệ thống sẽ cho bạn gửi lại email xác minh.',
            { message: message ?? t('Liên kết không hợp lệ hoặc đã hết hạn.') },
          )}
        </>
      }
    >
      <ButtonLink to="/login">{t('Đến trang Đăng nhập')}</ButtonLink>
    </ResultCard>
  );
}

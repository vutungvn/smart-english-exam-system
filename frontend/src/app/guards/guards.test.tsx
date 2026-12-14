import { screen } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { RedirectState } from '@/features/auth/home-path';
import { PERMISSION } from '@/features/auth/permissions';
import type { AuthState } from '@/store/slice/auth-slice';
import { makeUser } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { RequireAuth } from './RequireAuth';
import { RequirePermission } from './RequirePermission';
import { RequireRole } from './RequireRole';

// Trang Đăng nhập giả: hiện trang người dùng định vào để kiểm tra guard có ghi nhớ không
function LoginProbe() {
  const from = (useLocation().state as RedirectState | null)?.from;
  return <p>Trang đăng nhập (quay lại {from})</p>;
}

// Cây route giống app thật: RequireAuth → RequireRole → RequirePermission
function renderAt(path: string, auth: Partial<AuthState>) {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginProbe />} />
      <Route element={<RequireAuth />}>
        <Route path="/teacher/application" element={<p>Trang trạng thái hồ sơ</p>} />
        <Route path="/app/profile/password" element={<p>Trang đổi mật khẩu</p>} />
        <Route element={<RequireRole roles={['STUDENT']} />}>
          <Route path="/app" element={<p>Trang học viên</p>} />
        </Route>
        <Route element={<RequireRole roles={['TEACHER']} />}>
          <Route path="/teacher" element={<p>Trang giáo viên</p>} />
          <Route element={<RequirePermission permission={PERMISSION.QUESTION_VIEW} />}>
            <Route path="/teacher/questions" element={<p>Ngân hàng câu hỏi</p>} />
          </Route>
        </Route>
      </Route>
    </Routes>,
    { auth, route: path },
  );
}

const signedIn = (user = makeUser()): Partial<AuthState> => ({
  status: 'authenticated',
  accessToken: 'access-token',
  user,
});

describe('RequireAuth', () => {
  it('đang khôi phục phiên thì hiện màn chờ, chưa điều hướng', () => {
    renderAt('/app', { status: 'restoring' });
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải...');
    expect(screen.queryByText('Trang học viên')).not.toBeInTheDocument();
  });

  it('chưa đăng nhập thì sang /login và nhớ trang định vào', async () => {
    renderAt('/teacher/questions?page=2', { status: 'guest' });
    expect(
      await screen.findByText('Trang đăng nhập (quay lại /teacher/questions?page=2)'),
    ).toBeInTheDocument();
  });

  it('tài khoản bị buộc đổi mật khẩu chỉ ở được trang Đổi mật khẩu', async () => {
    renderAt('/app', signedIn(makeUser({ mustChangePassword: true })));
    expect(await screen.findByText('Trang đổi mật khẩu')).toBeInTheDocument();
  });

  it('giáo viên chưa được duyệt bị đưa về trang trạng thái hồ sơ', async () => {
    renderAt('/teacher', signedIn(makeUser({ role: 'TEACHER', pendingApproval: true })));
    expect(await screen.findByText('Trang trạng thái hồ sơ')).toBeInTheDocument();
  });
});

describe('RequireRole', () => {
  it('vào đúng khu vực của vai trò thì hiện trang', async () => {
    renderAt('/teacher', signedIn(makeUser({ role: 'TEACHER' })));
    expect(await screen.findByText('Trang giáo viên')).toBeInTheDocument();
  });

  it('học viên vào khu vực giáo viên bị đưa về trang chủ học viên', async () => {
    renderAt('/teacher', signedIn());
    expect(await screen.findByText('Trang học viên')).toBeInTheDocument();
    expect(screen.queryByText('Trang giáo viên')).not.toBeInTheDocument();
  });
});

describe('RequirePermission', () => {
  it('thiếu quyền question.view thì hiện thông báo không có quyền', async () => {
    renderAt('/teacher/questions', signedIn(makeUser({ role: 'TEACHER', permissions: [] })));
    expect(
      await screen.findByRole('heading', { name: 'Bạn không có quyền truy cập' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Ngân hàng câu hỏi')).not.toBeInTheDocument();
  });

  it('có quyền question.view thì vào được trang', async () => {
    renderAt(
      '/teacher/questions',
      signedIn(makeUser({ role: 'TEACHER', permissions: [PERMISSION.QUESTION_VIEW] })),
    );
    expect(await screen.findByText('Ngân hàng câu hỏi')).toBeInTheDocument();
  });
});

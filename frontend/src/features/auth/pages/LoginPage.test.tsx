import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { AuthSessionUser } from '@/api/generated';
import { makeUser } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { LoginPage } from './LoginPage';

// Không gọi backend thật: thay hook RTK Query bằng hàm giả (vi.hoisted để dùng được trong vi.mock)
const loginMock = vi.hoisted(() => vi.fn());
vi.mock('@/api/generated', () => ({ useLoginMutation: () => [loginMock] }));

function loginSucceeds(user: AuthSessionUser) {
  loginMock.mockReturnValue({
    unwrap: () => Promise.resolve({ data: { accessToken: 'access-token', expiresIn: 900, user } }),
  });
}

function loginFails(status: number, code: string, message: string, details: unknown = null) {
  loginMock.mockReturnValue({
    unwrap: () =>
      Promise.reject({
        status,
        data: { success: false, status, error: { code, message, details } },
      }),
  });
}

function renderLogin(from?: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/app" element={<p>Trang học viên</p>} />
      <Route path="/app/exams/de-1" element={<p>Trang đề thi</p>} />
      <Route path="/admin/profile/password" element={<p>Trang đổi mật khẩu</p>} />
    </Routes>,
    { route: { pathname: '/login', state: from ? { from } : null } },
  );
}

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/^Email/), email);
  await user.type(screen.getByLabelText(/^Mật khẩu/), password);
  await user.click(screen.getByRole('button', { name: /Đăng nhập ngay/ }));
}

describe('LoginPage', () => {
  it('bỏ trống thì báo lỗi ngay trên form, không gọi API', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByRole('button', { name: /Đăng nhập ngay/ }));

    expect(await screen.findByText('Vui lòng nhập email')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập mật khẩu')).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('đăng nhập thành công: lưu phiên vào store và về trang chủ theo vai trò', async () => {
    loginSucceeds(makeUser());
    const { store } = renderLogin();
    await fillAndSubmit('hocvien@example.com', 'Matkhau123');

    expect(await screen.findByText('Trang học viên')).toBeInTheDocument();
    expect(loginMock).toHaveBeenCalledWith({
      email: 'hocvien@example.com',
      password: 'Matkhau123',
    });
    expect(store.getState().auth).toMatchObject({
      status: 'authenticated',
      accessToken: 'access-token',
    });
  });

  it('quay lại trang đã định vào trước khi bị chuyển sang Đăng nhập', async () => {
    loginSucceeds(makeUser());
    renderLogin('/app/exams/de-1');
    await fillAndSubmit('hocvien@example.com', 'Matkhau123');

    expect(await screen.findByText('Trang đề thi')).toBeInTheDocument();
  });

  it('tài khoản bị buộc đổi mật khẩu vào thẳng trang Đổi mật khẩu', async () => {
    loginSucceeds(makeUser({ role: 'ADMIN', mustChangePassword: true }));
    renderLogin('/app/exams/de-1');
    await fillAndSubmit('admin@example.com', 'Matkhau123');

    expect(await screen.findByText('Trang đổi mật khẩu')).toBeInTheDocument();
  });

  it('sai mật khẩu: hiện lỗi chung kèm link khôi phục, vẫn là khách', async () => {
    loginFails(401, 'AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    const { store } = renderLogin();
    await fillAndSubmit('hocvien@example.com', 'Sai12345');

    expect(await screen.findByText('Email hoặc mật khẩu không đúng')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Khôi phục mật khẩu' })).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('guest');
  });

  it('lỗi VALIDATION_ERROR của server gắn vào đúng ô', async () => {
    loginFails(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', [
      { field: 'email', message: 'Email không đúng định dạng' },
    ]);
    renderLogin();
    await fillAndSubmit('hocvien@example.com', 'Matkhau123');

    expect(await screen.findByText('Email không đúng định dạng')).toBeInTheDocument();
    expect(screen.queryByText('Dữ liệu không hợp lệ')).not.toBeInTheDocument();
  });
});

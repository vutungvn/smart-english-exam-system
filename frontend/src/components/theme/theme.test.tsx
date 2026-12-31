import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY } from '@/lib/theme';
import { sessionCleared } from '@/store/slice/auth-slice';
import { renderWithProviders } from '@/test/render';
import { ThemeMenu } from './ThemeMenu';
import { ThemeSync } from './ThemeSync';

const isDark = () => document.documentElement.classList.contains('dark');

// jsdom không có matchMedia: giả lập máy đang sáng/tối và việc máy đổi chế độ
let systemDark = false;
const listeners = new Set<() => void>();
function setSystemDark(value: boolean) {
  systemDark = value;
  act(() => listeners.forEach((listener) => listener()));
}

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  listeners.clear();
  systemDark = false;
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return systemDark;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
});

function renderTheme() {
  return renderWithProviders(
    <>
      <ThemeSync />
      <ThemeMenu />
    </>,
  );
}

async function choose(name: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /Giao diện/ }));
  await user.click(screen.getByRole('menuitemradio', { name }));
}

describe('Giao diện sáng/tối', () => {
  it('lần đầu vào dùng giao diện sáng, kể cả khi máy đang tối', () => {
    systemDark = true;
    renderTheme();
    expect(isDark()).toBe(false);
    expect(screen.getByRole('button', { name: 'Giao diện: Sáng' })).toBeInTheDocument();
  });

  it('chọn Tối: đổi ngay, và mở lại trang vẫn tối', async () => {
    const { unmount } = renderTheme();
    await choose('Tối');
    expect(isDark()).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');

    unmount();
    document.documentElement.classList.remove('dark');
    renderTheme();
    expect(isDark()).toBe(true);
  });

  it('Theo hệ thống: đổi theo máy; chọn Sáng rồi thì không theo nữa', async () => {
    renderTheme();
    await choose('Theo hệ thống');
    expect(isDark()).toBe(false);
    setSystemDark(true);
    expect(isDark()).toBe(true);

    await choose('Sáng');
    setSystemDark(true);
    expect(isDark()).toBe(false);
  });

  it('đổi ở tab khác thì tab này đổi theo', () => {
    renderTheme();
    fireEvent(window, new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'dark' }));
    expect(isDark()).toBe(true);
    fireEvent(window, new StorageEvent('storage', { key: 'khac', newValue: 'light' }));
    expect(isDark()).toBe(true);
  });

  it('đăng xuất không làm mất lựa chọn', async () => {
    const { store } = renderTheme();
    await choose('Tối');
    act(() => {
      store.dispatch(sessionCleared());
    });
    expect(isDark()).toBe(true);
  });

  it('trình duyệt chặn lưu trữ: vẫn đổi được', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderTheme();
    expect(isDark()).toBe(false);
    await choose('Tối');
    expect(isDark()).toBe(true);
  });
});

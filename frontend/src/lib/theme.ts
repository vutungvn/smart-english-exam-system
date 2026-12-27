/** Lựa chọn giao diện của người dùng; 'system' đi theo cài đặt sáng/tối của máy */
export type ThemePreference = 'light' | 'dark' | 'system';

// Khóa và cách tính phải khớp với đoạn script trong index.html (chạy trước khi React tải xong)
export const THEME_STORAGE_KEY = 'theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Giá trị lạ hoặc chưa chọn lần nào: về giao diện sáng */
export function parseTheme(value: string | null): ThemePreference {
  return value === 'dark' || value === 'system' ? value : 'light';
}

// localStorage có thể bị chặn (chế độ riêng tư): khi đó vẫn đổi được, chỉ không nhớ qua lần tải trang
export function readTheme(): ThemePreference {
  try {
    return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'light';
  }
}

export function saveTheme(preference: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Không lưu được thì bỏ qua
  }
}

/** Gắn class `dark` lên <html>; color-scheme để thanh cuộn, ô chọn ngày của trình duyệt cũng tối theo */
export function applyTheme(preference: ThemePreference) {
  const dark =
    preference === 'dark' || (preference === 'system' && window.matchMedia(DARK_QUERY).matches);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
}

/** Gọi lại khi máy đổi sáng/tối. Trả về hàm hủy theo dõi */
export function watchSystemTheme(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

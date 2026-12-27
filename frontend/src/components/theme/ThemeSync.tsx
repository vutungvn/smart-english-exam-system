import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/hooks/hooks';
import { applyTheme, parseTheme, THEME_STORAGE_KEY, watchSystemTheme } from '@/lib/theme';
import { themeChanged } from '@/store/slice/theme-slice';

/** Đưa lựa chọn giao diện lên trang, theo dõi máy đổi sáng/tối và các tab khác. Đặt một lần ở App */
export function ThemeSync() {
  const dispatch = useAppDispatch();
  const preference = useAppSelector((state) => state.theme.preference);

  useEffect(() => {
    applyTheme(preference);
    if (preference !== 'system') return;
    return watchSystemTheme(() => applyTheme('system'));
  }, [preference]);

  // Sự kiện storage chỉ bắn ở các tab khác, không bắn ở tab vừa đổi. key null: localStorage bị xóa sạch
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) {
        dispatch(themeChanged(parseTheme(event.newValue)));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [dispatch]);

  return null;
}

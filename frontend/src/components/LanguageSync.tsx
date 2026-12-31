import { useEffect } from 'react';
import { applyLanguage } from '@/i18n';
import { LANGUAGE_STORAGE_KEY, parseLanguage } from '@/i18n/language';

/** Đổi theo khi người dùng chọn ngôn ngữ ở tab khác. Đặt một lần ở App */
export function LanguageSync() {
  // Sự kiện storage chỉ bắn ở các tab khác. key null: localStorage bị xóa sạch
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === LANGUAGE_STORAGE_KEY || event.key === null) {
        applyLanguage(parseLanguage(event.newValue)).catch(() => {
          // Mất mạng, chưa tải được từ điển: tab này giữ ngôn ngữ cũ
        });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return null;
}

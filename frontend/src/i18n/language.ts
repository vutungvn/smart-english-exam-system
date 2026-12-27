export type Language = 'vi' | 'en';

// Khóa phải khớp với đoạn script trong index.html (đặt lang trước khi React tải xong)
export const LANGUAGE_STORAGE_KEY = 'language';

/** Giá trị lạ hoặc chưa chọn lần nào: về tiếng Việt, không đoán theo ngôn ngữ của máy */
export function parseLanguage(value: string | null): Language {
  return value === 'en' ? 'en' : 'vi';
}

// localStorage có thể bị chặn (chế độ riêng tư): khi đó vẫn đổi được, chỉ không nhớ qua lần tải trang
export function readLanguage(): Language {
  try {
    return parseLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return 'vi';
  }
}

export function saveLanguage(language: Language) {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Không lưu được thì bỏ qua
  }
}

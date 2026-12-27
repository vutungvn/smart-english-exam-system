import i18next from 'i18next';
import { initReactI18next, useTranslation as useI18nextTranslation } from 'react-i18next';
import { parseLanguage, saveLanguage, type Language } from './language';

/*
 * Khóa dịch chính là câu tiếng Việt: t('Đăng nhập'). Tiếng Việt không cần từ điển, tiếng Anh nằm ở
 * src/i18n/en/. Câu chưa có bản dịch hiện nguyên tiếng Việt; dictionary.test.ts báo khi thiếu.
 * Số nhiều tiếng Anh: '{{total}} question{{total, s}}' thêm "s" khi total khác 1.
 */
void i18next.use(initReactI18next).init({
  lng: 'vi',
  fallbackLng: false,
  resources: {},
  partialBundledLanguages: true,
  initAsync: false,
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false }, // React đã tự escape
  react: { useSuspense: false },
});
i18next.services.formatter?.add('s', (value) => (String(value) === '1' ? '' : 's'));
// '{{noun, agree(by: total)}}': danh từ truyền vào ở số nhiều ("tests"), bỏ "s" khi total là 1
i18next.services.formatter?.add('agree', (value: string, _lng, options: Record<string, unknown>) =>
  String(options[options.by as string]) === '1' ? value.replace(/s$/, '') : value,
);

declare const messageBrand: unique symbol;
/**
 * Câu khai báo ở hằng số ngoài component, chưa dịch. Cố ý không phải `string` để TypeScript báo lỗi
 * nếu đem hiển thị mà quên gọi t().
 */
export type Msg = { readonly [messageBrand]: true };

/** Đánh dấu câu cần dịch trong hằng số: { DRAFT: msg('Bản nháp') } → t(LABELS.DRAFT) khi hiển thị */
export const msg = (text: string) => text as unknown as Msg;

export type Translate = (text: string | Msg, params?: Record<string, unknown>) => string;

/** Dùng trong hàm thường. Component phải gọi useTranslation() để vẽ lại khi đổi ngôn ngữ */
export const t: Translate = (text, params) =>
  i18next.t(text as unknown as string, params as Record<string, string>) as string;

export function useTranslation() {
  const { t: translate, i18n } = useI18nextTranslation();
  return {
    t: translate as unknown as Translate,
    language: parseLanguage(i18n.language),
  };
}

export const currentLanguage = (): Language => parseLanguage(i18next.language);

/**
 * Dịch câu báo lỗi lưu sẵn (Zod, form) đúng lúc hiển thị để lỗi đang hiện cũng đổi theo ngôn ngữ.
 * Câu có số được tra theo mẫu: "Tối đa 72 ký tự" → "Tối đa {{0}} ký tự".
 */
export function translateMessage(message: string): string {
  if (currentLanguage() === 'vi' || i18next.exists(message)) return t(message);
  const numbers: Record<string, string> = {};
  const pattern = message.replace(/\d+(?:[.,]\d+)*/g, (value) => {
    const name = String(Object.keys(numbers).length);
    numbers[name] = value.replace(/\.(?=\d{3})/g, ','); // 20.000 → 20,000
    return `{{${name}}}`;
  });
  return i18next.exists(pattern) ? t(pattern, numbers) : message;
}

/** Câu lỗi backend trả về là tiếng Việt: tiếng Anh ưu tiên bản dịch đúng câu, không có thì theo mã */
export function translateServerError(code: string, message: string): string {
  if (currentLanguage() === 'vi') return message;
  const translated = translateMessage(message);
  if (translated !== message) return translated;
  return serverErrors[code] ?? t('Đã có lỗi xảy ra, vui lòng thử lại sau');
}

/** Lỗi từng ô do backend kiểm tra; câu chưa có bản dịch thì báo chung */
export function translateFieldError(message: string): string {
  if (currentLanguage() === 'vi') return message;
  const translated = translateMessage(message);
  return translated === message ? t('Giá trị không hợp lệ') : translated;
}

let requested: Language = 'vi';
let serverErrors: Partial<Record<string, string>> = {};

/** Từ điển tiếng Anh tải riêng, chỉ khi cần. Tải lỗi (mất mạng) thì ném lỗi và giữ ngôn ngữ cũ */
export async function applyLanguage(language: Language) {
  requested = language;
  if (language === 'en' && !i18next.hasResourceBundle('en', 'translation')) {
    const { en, SERVER_ERRORS } = await import('./en');
    serverErrors = SERVER_ERRORS;
    i18next.addResourceBundle('en', 'translation', en);
  }
  // Người dùng đã chọn lại ngôn ngữ khác trong lúc chờ tải: bỏ lần chọn cũ
  if (requested !== language) return;
  await i18next.changeLanguage(language);
  document.documentElement.lang = language;
}

/** Người dùng chọn ngôn ngữ: đổi ngay và nhớ cho lần sau */
export async function changeLanguage(language: Language) {
  await applyLanguage(language);
  if (requested === language) saveLanguage(language);
}

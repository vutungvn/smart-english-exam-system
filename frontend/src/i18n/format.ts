import { currentLanguage } from '.';

/** Tiếng Anh dùng en-GB: ngày trước tháng, giờ 24h, cùng thứ tự với tiếng Việt */
export const currentLocale = () => (currentLanguage() === 'en' ? 'en-GB' : 'vi-VN');

function perLocale<T>(create: (locale: string) => T) {
  const cache = new Map<string, T>();
  return () => {
    const locale = currentLocale();
    const cached = cache.get(locale) ?? create(locale);
    cache.set(locale, cached);
    return cached;
  };
}

/** Như Intl.DateTimeFormat nhưng theo ngôn ngữ đang chọn, khai báo một lần ngoài component được */
export function localDateTimeFormat(options: Intl.DateTimeFormatOptions) {
  const get = perLocale((locale) => new Intl.DateTimeFormat(locale, options));
  return {
    format: (date?: Date | number) => get().format(date),
    formatToParts: (date?: Date | number) => get().formatToParts(date),
  };
}

export function localNumberFormat(options?: Intl.NumberFormatOptions) {
  const get = perLocale((locale) => new Intl.NumberFormat(locale, options));
  return { format: (value: number) => get().format(value) };
}

export function localRelativeTimeFormat(options?: Intl.RelativeTimeFormatOptions) {
  const get = perLocale((locale) => new Intl.RelativeTimeFormat(locale, options));
  return {
    format: (value: number, unit: Intl.RelativeTimeFormatUnit) => get().format(value, unit),
  };
}

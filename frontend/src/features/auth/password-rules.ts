import { msg } from '@/i18n';
export const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

export const PASSWORD_RULES = [
  {
    label: msg('8–72 ký tự'),
    short: msg('8–72 ký tự'),
    test: (v: string) => v.length >= 8 && v.length <= 72,
  },
  { label: msg('Có chữ hoa (A-Z)'), short: msg('Chữ hoa'), test: (v: string) => /[A-Z]/.test(v) },
  {
    label: msg('Có chữ thường (a-z)'),
    short: msg('Chữ thường'),
    test: (v: string) => /[a-z]/.test(v),
  },
  { label: msg('Có chữ số (0-9)'), short: msg('Chữ số'), test: (v: string) => /\d/.test(v) },
] as const;

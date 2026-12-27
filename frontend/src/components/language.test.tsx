import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyLanguage,
  t,
  translateFieldError,
  translateMessage,
  translateServerError,
  useTranslation,
} from '@/i18n';
import { localNumberFormat } from '@/i18n/format';
import { LANGUAGE_STORAGE_KEY, readLanguage } from '@/i18n/language';
import { renderWithProviders } from '@/test/render';
import { FieldError } from './form/FieldError';
import { LanguageMenu } from './LanguageMenu';
import { LanguageSync } from './LanguageSync';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

function Form() {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  return (
    <>
      <input
        aria-label={t('Mật khẩu')}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <FieldError message="Nhập số nguyên" />
    </>
  );
}

const renderLanguage = () =>
  renderWithProviders(
    <>
      <LanguageSync />
      <LanguageMenu />
      <Form />
    </>,
  );

async function choose(name: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /Ngôn ngữ|Language/ }));
  await user.click(screen.getByRole('menuitemradio', { name: new RegExp(name) }));
}

describe('Đổi ngôn ngữ', () => {
  it('lần đầu vào dùng tiếng Việt, giá trị lạ cũng về tiếng Việt', () => {
    expect(readLanguage()).toBe('vi');
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');
    expect(readLanguage()).toBe('vi');
  });

  it('chọn English: đổi ngay, nhớ lựa chọn, giữ dữ liệu đang nhập và đổi cả lỗi đang hiện', async () => {
    renderLanguage();
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'abc');
    expect(screen.getByRole('alert')).toHaveTextContent('Nhập số nguyên');

    await choose('English');

    expect(await screen.findByLabelText('Password')).toHaveValue('abc');
    expect(screen.getByRole('alert')).not.toHaveTextContent('Nhập số nguyên');
    expect(document.documentElement.lang).toBe('en');
    expect(readLanguage()).toBe('en');

    await choose('Tiếng Việt');
    expect(await screen.findByLabelText('Mật khẩu')).toHaveValue('abc');
    expect(readLanguage()).toBe('vi');
  });

  it('tab khác đổi ngôn ngữ thì tab này đổi theo, xóa localStorage thì về tiếng Việt', async () => {
    renderLanguage();
    fireEvent(window, new StorageEvent('storage', { key: LANGUAGE_STORAGE_KEY, newValue: 'en' }));
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
    fireEvent(window, new StorageEvent('storage', { key: null }));
    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
  });

  it('localStorage bị chặn vẫn đổi được', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderLanguage();
    await choose('English');
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
  });

  it('đổi liên tiếp thì theo lần chọn cuối', async () => {
    await act(async () => {
      await Promise.all([applyLanguage('en'), applyLanguage('vi')]);
    });
    await waitFor(() => expect(document.documentElement.lang).toBe('vi'));
    expect(t('Mật khẩu')).toBe('Mật khẩu');
  });
});

describe('Dịch câu', () => {
  it('tiếng Việt giữ nguyên câu của backend', () => {
    expect(translateServerError('NOT_FOUND', 'Không tìm thấy đề')).toBe('Không tìm thấy đề');
    expect(translateFieldError('Sai định dạng')).toBe('Sai định dạng');
  });

  it('tiếng Anh: lỗi server theo mã, mã lạ và lỗi ô chưa dịch dùng câu chung', async () => {
    await applyLanguage('en');
    expect(translateServerError('AUTH_INVALID_CREDENTIALS', 'Câu chưa có bản dịch')).toBe(
      'Incorrect email or password',
    );
    expect(translateServerError('MA_LA', 'Câu chưa có bản dịch')).toBe(
      'Something went wrong. Please try again later',
    );
    expect(translateFieldError('Câu chưa có bản dịch')).toBe('Invalid value');
  });

  it('câu lỗi có số tra theo mẫu, câu thiếu bản dịch hiện tiếng Việt', async () => {
    await applyLanguage('en');
    expect(translateMessage('Từ 1 đến 20.000')).toBe('From 1 to 20,000');
    expect(t('Câu chưa có bản dịch')).toBe('Câu chưa có bản dịch');
  });

  it('số nhiều và định dạng số theo ngôn ngữ', async () => {
    const words = (count: number) => t('{{words}} từ', { words: count });
    expect(words(1)).toBe('1 từ');
    await applyLanguage('en');
    expect([words(0), words(1), words(2)]).toEqual(['0 words', '1 word', '2 words']);
    expect(localNumberFormat().format(1234.5)).toBe('1,234.5');
  });
});

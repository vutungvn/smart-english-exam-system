import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileText, ListChecks } from 'lucide-react';
import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { PERMISSION, type PermissionCode } from '@/features/auth/permissions';
import { makeUser } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { TopbarSearch, type SearchTarget } from './TopbarSearch';
import { msg } from '@/i18n';

const TARGETS: SearchTarget[] = [
  {
    to: '/teacher/questions',
    noun: msg('câu hỏi'),
    label: msg('Ngân hàng câu hỏi'),
    hint: msg('Theo nội dung câu hỏi'),
    icon: ListChecks,
    permission: PERMISSION.QUESTION_VIEW,
  },
  {
    to: '/teacher/exams',
    noun: msg('đề thi'),
    label: msg('Đề thi'),
    hint: msg('Theo tên đề'),
    icon: FileText,
    permission: PERMISSION.EXAM_VIEW,
  },
];

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <p data-testid="location">{pathname + search}</p>;
}

function setup(permissions: PermissionCode[] = [PERMISSION.QUESTION_VIEW, PERMISSION.EXAM_VIEW]) {
  renderWithProviders(
    <>
      <TopbarSearch targets={TARGETS} />
      <LocationProbe />
    </>,
    {
      route: '/teacher',
      auth: { status: 'authenticated', user: makeUser({ role: 'TEACHER', permissions }) },
    },
  );
  return userEvent.setup();
}

const location = () => screen.getByTestId('location').textContent;
const queryParam = () => new URLSearchParams(location()?.split('?')[1]).get('q');

describe('TopbarSearch', () => {
  it('Enter mở mục đầu tiên kèm từ khóa đã cắt khoảng trắng, rồi xóa ô nhập', async () => {
    const user = setup();
    await user.type(screen.getByRole('combobox'), '  thư & email {Enter}');

    expect(location()).toMatch(/^\/teacher\/questions\?/);
    expect(queryParam()).toBe('thư & email');
    expect(screen.getByRole('combobox')).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('phím mũi tên chọn mục khác', async () => {
    const user = setup();
    await user.type(screen.getByRole('combobox'), 'ets{ArrowDown}{Enter}');
    expect(location()).toBe('/teacher/exams?q=ets');
  });

  it('bấm chuột vào một mục', async () => {
    const user = setup();
    await user.type(screen.getByRole('combobox'), 'ets');
    await user.click(screen.getByRole('option', { name: /Tìm “ets” trong Đề thi/ }));
    expect(location()).toBe('/teacher/exams?q=ets');
  });

  it('chỉ có khoảng trắng thì không hiện menu, Enter không chuyển trang', async () => {
    const user = setup();
    await user.type(screen.getByRole('combobox'), '   {Enter}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(location()).toBe('/teacher');
  });

  it('Esc đóng menu và giữ từ khóa', async () => {
    const user = setup();
    await user.type(screen.getByRole('combobox'), 'ets{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('ets');
  });

  it('ẩn mục không có quyền, placeholder đổi theo', async () => {
    const user = setup([PERMISSION.EXAM_VIEW]);
    await user.type(screen.getByPlaceholderText('Tìm đề thi…'), 'ets');
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  it('không có quyền với mục nào thì ẩn cả ô tìm kiếm', () => {
    setup([]);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});

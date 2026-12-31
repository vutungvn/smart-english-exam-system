import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExamFormDialog } from './ExamFormDialog';

function setup() {
  render(<ExamFormDialog open onOpenChange={vi.fn()} onSubmit={vi.fn()} />);
  return {
    duration: screen.getByLabelText<HTMLInputElement>(/Thời gian làm bài/),
    choose: (name: RegExp) => fireEvent.click(screen.getByRole('radio', { name })),
  };
}

describe('ExamFormDialog: thời gian theo loại đề', () => {
  it('đổi qua lại giữa các loại đề luôn điền đúng thời gian gợi ý', () => {
    const { duration, choose } = setup();
    expect(duration.value).toBe('120');
    choose(/Đề Speaking/);
    expect(duration.value).toBe('60');
    choose(/Đề LR/);
    expect(duration.value).toBe('120');
    choose(/Luyện tập theo Part/);
    expect(duration.value).toBe('20');
    choose(/Đề Speaking/);
    expect(duration.value).toBe('60');
  });

  it('đổi loại đề đặt lại cả thời gian đã tự nhập, bấm lại loại đang chọn thì giữ nguyên', () => {
    const { duration, choose } = setup();
    fireEvent.change(duration, { target: { value: '90' } });
    choose(/Đề LR/);
    expect(duration.value).toBe('90');
    choose(/Đề Speaking/);
    expect(duration.value).toBe('60');
  });
});

import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeUser } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { panelClosed } from '@/store/slice/ai-chat-slice';
import { AiAssistantFab } from './AiAssistantFab';

const auth = { status: 'authenticated' as const, user: makeUser({ fullName: 'Vũ Thanh Tùng' }) };
const render = () => renderWithProviders(<AiAssistantFab />, { auth });

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  // jsdom không có matchMedia
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

describe('AiAssistantFab', () => {
  it('chào bằng tên gọi; bấm nút hoặc robot thì mở khung chat và tự ẩn', () => {
    const { store, container } = render();
    expect(screen.getByText('Chào Tùng!')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Hỏi trợ giảng AI' });
    fireEvent.click(button);
    expect(store.getState().aiChat.panelOpen).toBe(true);
    expect(container.firstChild).toHaveClass('invisible');

    act(() => void store.dispatch(panelClosed()));
    expect(container.firstChild).not.toHaveClass('invisible');
    fireEvent.click(container.querySelector('button[aria-hidden]')!);
    expect(store.getState().aiChat.panelOpen).toBe(true);
    // Đóng khung thì focus về nút chính, không về hình robot (ẩn với bàn phím)
    expect(button).toHaveFocus();
  });

  it('nút X chỉ đóng lời chào, robot vẫn còn; tải lại trang không hiện lại lời chào', () => {
    const { unmount, container } = render();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng lời chào' }));
    expect(screen.queryByText('Chào Tùng!')).not.toBeInTheDocument();
    expect(container.querySelector('svg[viewBox="0 0 160 196"]')).toBeInTheDocument();

    unmount();
    render();
    expect(screen.queryByText('Chào Tùng!')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hỏi trợ giảng AI' })).toBeInTheDocument();
  });

  it('đã đóng lời chào thì rê chuột vào robot hiện lại, rời chuột thì ẩn', async () => {
    const { container } = render();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng lời chào' }));

    const robot = container.querySelector('button[aria-hidden]')!;
    fireEvent.pointerEnter(robot, { pointerType: 'mouse' });
    expect(screen.getByText('Chào Tùng!')).toBeInTheDocument();

    fireEvent.pointerLeave(robot.parentElement!, { pointerType: 'mouse' });
    await waitFor(() => expect(screen.queryByText('Chào Tùng!')).not.toBeInTheDocument());
  });

  it('mỗi lần rê chuột vào robot là một hiệu ứng khác, hết 3 hiệu ứng thì quay lại từ đầu', () => {
    const { container } = render();
    const robot = container.querySelector('svg[viewBox="0 0 160 196"]')!;
    const seen = [1, 2, 3, 4].map(() => {
      fireEvent.pointerEnter(robot, { pointerType: 'mouse' });
      fireEvent.pointerLeave(robot, { pointerType: 'mouse' });
      return robot.getAttribute('data-effect');
    });
    expect(seen).toEqual(['jump', 'spin', 'dance', 'jump']);
  });
});

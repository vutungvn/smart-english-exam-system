import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCountdown, useRemaining } from './use-countdown';

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T06:30:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('không có deadline thì không đếm giờ', () => {
    const { result } = renderHook(() => useCountdown(null));
    expect(result.current).toBeNull();
  });

  it('giảm mỗi giây và dừng ở 0, không âm', () => {
    const deadline = Date.now() + 3000;
    const { result } = renderHook(() => useCountdown(deadline));
    expect(result.current).toBe(3);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current).toBe(2);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe(0);
  });

  it('dữ liệu tải từ 20 giây trước vẫn ra đúng thời gian còn lại', () => {
    const { result } = renderHook(() => useRemaining(60, Date.now() - 20_000));
    expect(result.current).toBe(40);
  });

  it('tải lại thì đếm theo số giây mới của server', () => {
    const { result, rerender } = renderHook(
      ({ seconds, loadedAt }) => useRemaining(seconds, loadedAt),
      { initialProps: { seconds: 60, loadedAt: Date.now() } },
    );
    rerender({ seconds: 30, loadedAt: Date.now() });
    expect(result.current).toBe(30);
  });
});

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAnswerSync } from './use-answer-sync';

const save = vi.hoisted(() => vi.fn());

vi.mock('@/api/generated', () => ({
  useSaveAnswerMutation: () => [(arg: unknown) => ({ unwrap: () => save(arg) as unknown })],
  useSyncAnswersMutation: () => [vi.fn()],
}));

const failure = (status: number, code: string) => ({
  status,
  data: { success: false, status, error: { code, message: 'Lỗi', details: null } },
});

const mount = () =>
  renderHook(() =>
    useAnswerSync({
      attemptId: 'a1',
      serverAnswers: [],
      onRemaining: vi.fn(),
      onClosed: vi.fn(),
    }),
  );

describe('useAnswerSync: lưu câu trả lời bị từ chối', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    save.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    [429, 'TOO_MANY_REQUESTS'],
    [500, 'INTERNAL_SERVER_ERROR'],
    [503, 'SERVICE_UNAVAILABLE'],
  ])('%i (%s): giữ câu trả lời và tự gửi lại', async (status, code) => {
    save
      .mockRejectedValueOnce(failure(status, code))
      .mockResolvedValue({ data: { remainingSeconds: 60 } });
    const { result } = mount();

    act(() => result.current.change('q1', { selectedOptionId: 'o1' }));
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.status.pending).toBe(1);

    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        saveAnswerDto: expect.objectContaining({ selectedOptionId: 'o1' }) as unknown,
      }),
    );
    expect(result.current.status).toMatchObject({ state: 'saved', pending: 0 });
  });

  it('dữ liệu sai (400): bỏ khỏi hàng đợi, không gửi lại mãi', async () => {
    save.mockRejectedValue(failure(400, 'VALIDATION_ERROR'));
    const { result } = mount();

    act(() => result.current.change('q1', { selectedOptionId: 'o1' }));
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.status).toMatchObject({ state: 'error', pending: 0 });
  });
});

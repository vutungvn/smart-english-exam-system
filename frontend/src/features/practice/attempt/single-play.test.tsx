import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SinglePlayer } from './SinglePlayer';
import { useAudioPlays } from './use-audio-plays';

interface SaveArg {
  audioId: string;
  saveAudioPlayDto: { positionSeconds: number; finished: boolean };
}
const save = vi.hoisted(() => vi.fn());

vi.mock('@/api/generated', () => {
  // Hàm gọi mutation của RTK Query giữ nguyên qua các lần render
  const trigger = (arg: unknown) => ({ unwrap: () => save(arg) as unknown });
  return { useSaveAudioPlayMutation: () => [trigger] };
});

/** Server ghi nhận đúng những gì gửi lên */
const echo = ({ audioId, saveAudioPlayDto }: SaveArg) =>
  Promise.resolve({ data: { audioId, ...saveAudioPlayDto } });
const offline = { status: 'FETCH_ERROR', error: 'offline' };

type ServerPlays = Parameters<typeof useAudioPlays>[0]['serverPlays'];

function Exam({
  serverPlays = [],
  halted = false,
}: {
  serverPlays?: ServerPlays;
  halted?: boolean;
}) {
  const control = useAudioPlays({ attemptId: 'a1', enabled: true, serverPlays, halted });
  if (!control) return null;
  return (
    <>
      <SinglePlayer audioId="q1" src="blob:1" control={control} />
      <SinglePlayer audioId="q2" src="blob:2" control={control} />
    </>
  );
}

const audioAt = (index: number) => document.querySelectorAll('audio')[index];
const playTo = (audio: HTMLAudioElement, seconds: number) => {
  audio.currentTime = seconds;
  fireEvent.timeUpdate(audio);
};
const click = (button: HTMLElement) =>
  act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });

beforeEach(() => {
  localStorage.clear();
  save.mockReset().mockImplementation(echo);
  // jsdom không phát được audio: giả lập play/pause bắn đúng sự kiện
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLElement) {
    fireEvent.play(this);
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLElement) {
    fireEvent.pause(this);
  });
});
afterEach(() => vi.restoreAllMocks());

describe('SinglePlayer', () => {
  it('đang phát thì khóa nút của mọi audio; nghe hết thì không phát lại được', async () => {
    render(<Exam />);
    await click(screen.getAllByRole('button', { name: 'Phát' })[0]);
    for (const button of screen.getAllByRole('button', { name: 'Phát' })) {
      expect(button).toBeDisabled();
    }

    const audio = audioAt(0);
    playTo(audio, 20);
    await act(async () => {
      fireEvent.ended(audio);
      await Promise.resolve();
    });
    expect(screen.getByRole('button', { name: 'Đã nghe' })).toBeDisabled();
    expect(screen.getAllByRole('progressbar')[0]).toHaveAttribute('aria-valuenow', '100');
    // Phím media trên tai nghe cũng không phát lại được
    const pause = vi.mocked(HTMLMediaElement.prototype.pause);
    pause.mockClear();
    fireEvent.play(audio);
    expect(pause).toHaveBeenCalled();
    expect(screen.getAllByRole('button', { name: 'Phát' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Phát' })).toBeEnabled();
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        audioId: 'q1',
        saveAudioPlayDto: { positionSeconds: 20, finished: true },
      }),
    );
  });

  it('tải lại trang giữa chừng: nghe tiếp từ chỗ dừng, tua lùi bị kéo về', async () => {
    const first = render(<Exam />);
    await click(screen.getAllByRole('button', { name: 'Phát' })[0]);
    playTo(audioAt(0), 7.5);
    first.unmount();

    render(<Exam />);
    await click(screen.getByRole('button', { name: 'Nghe tiếp' }));
    const audio = audioAt(0);
    expect(audio.currentTime).toBe(7.5);
    audio.currentTime = 1;
    fireEvent.seeking(audio);
    expect(audio.currentTime).toBe(7.5);
  });

  it('đã nghe hết ở tab khác: bấm phát thì dừng ngay', async () => {
    save.mockImplementation(({ audioId }: SaveArg) =>
      Promise.resolve({ data: { audioId, positionSeconds: 20, finished: true } }),
    );
    render(<Exam />);
    await click(screen.getAllByRole('button', { name: 'Phát' })[0]);
    expect(await screen.findByRole('button', { name: 'Đã nghe' })).toBeDisabled();
  });

  it('trình duyệt không cho phát: báo lỗi, chưa mất lượt nghe', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new Error('NotAllowedError'));
    render(<Exam />);
    await click(screen.getAllByRole('button', { name: 'Phát' })[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('chưa mất lượt nghe');
    expect(save).not.toHaveBeenCalled();
  });

  it('tệp lỗi khi đang phát: báo lỗi, mở khóa audio khác', async () => {
    render(<Exam />);
    await click(screen.getAllByRole('button', { name: 'Phát' })[0]);
    await act(async () => {
      fireEvent.error(audioAt(0));
      await Promise.resolve();
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    for (const button of screen.getAllByRole('button', { name: 'Phát' })) {
      expect(button).toBeEnabled();
    }
  });

  it('hết giờ: dừng phát', async () => {
    const { rerender } = render(<Exam />);
    await click(screen.getAllByRole('button', { name: 'Phát' })[0]);
    playTo(audioAt(0), 3);
    rerender(<Exam halted />);
    expect(screen.getByRole('button', { name: 'Nghe tiếp' })).toBeDisabled();
  });
});

describe('useAudioPlays', () => {
  const mount = (serverPlays: ServerPlays = [], enabled = true) =>
    renderHook(() => useAudioPlays({ attemptId: 'a1', enabled, serverPlays, halted: false }));

  it('bài không giới hạn lượt nghe: trả null', () => {
    expect(mount([], false).result.current).toBeNull();
  });

  it('mất mạng: giữ vị trí trên máy, có mạng lại thì gửi', async () => {
    save.mockRejectedValue(offline);
    const { result } = mount();
    await act(() => result.current!.start('q1', 0));
    act(() => result.current!.record('q1', 9));
    await act(async () => {
      result.current!.stop('q1', true);
      await Promise.resolve();
    });
    expect(result.current!.plays.q1).toEqual({ positionSeconds: 9, finished: true });

    save.mockReset().mockImplementation(echo);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
    });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ saveAudioPlayDto: { positionSeconds: 9, finished: true } }),
    );
  });

  it('server nghe xa hơn máy này: lấy vị trí của server', () => {
    localStorage.setItem(
      'smart-exam:audio-plays:a1',
      JSON.stringify({ q1: { positionSeconds: 4, finished: false } }),
    );
    const { result } = mount([{ audioId: 'q1', positionSeconds: 11, finished: false }]);
    expect(result.current!.plays.q1.positionSeconds).toBe(11);
  });
});

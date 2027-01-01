import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isTemporaryError, toApiError } from '@/api/errors';
import { useSaveAudioPlayMutation, type AttemptAudioPlayItem } from '@/api/generated';
import { furthest, type AudioPlay, type AudioPlays, type SinglePlay } from './single-play';

/** Gửi vị trí đang nghe lên server mỗi 5 giây, cũng là nhịp gửi lại khi mất mạng */
const SYNC_MS = 5000;
const NOT_PLAYED: AudioPlay = { positionSeconds: 0, finished: false };

const storageKey = (attemptId: string) => `smart-exam:audio-plays:${attemptId}`;

// localStorage có thể bị chặn (chế độ riêng tư): khi đó chỉ còn vị trí lưu ở server
function loadPlays(attemptId: string): AudioPlays {
  try {
    return JSON.parse(localStorage.getItem(storageKey(attemptId)) ?? '{}') as AudioPlays;
  } catch {
    return {};
  }
}

function savePlays(attemptId: string, plays: AudioPlays): void {
  try {
    localStorage.setItem(storageKey(attemptId), JSON.stringify(plays));
  } catch {
    // bỏ qua
  }
}

export function clearAudioPlays(attemptId: string): void {
  try {
    localStorage.removeItem(storageKey(attemptId));
  } catch {
    // bỏ qua
  }
}

interface Options {
  attemptId: string;
  /** false: bài không giới hạn lượt nghe, hook không làm gì */
  enabled: boolean;
  serverPlays: AttemptAudioPlayItem[];
  halted: boolean;
}

/**
 * Lượt nghe Listening ở đề full test. Vị trí ghi ngay vào localStorage (tải lại trang, mất mạng vẫn
 * còn) và gửi lên server định kỳ (đổi máy vẫn còn). Cả hai nơi chỉ tăng nên gửi lại bao nhiêu lần
 * cũng được. Trả về null khi bài không giới hạn lượt nghe
 */
export function useAudioPlays({
  attemptId,
  enabled,
  serverPlays,
  halted,
}: Options): SinglePlay | null {
  const [savePlay] = useSaveAudioPlayMutation();
  const [initial] = useState(() => {
    const server: AudioPlays = {};
    for (const { audioId, positionSeconds, finished } of serverPlays) {
      server[audioId] = { positionSeconds, finished };
    }
    const plays = { ...server };
    const unsent: string[] = [];
    for (const [audioId, local] of Object.entries(enabled ? loadPlays(attemptId) : {})) {
      const merged = furthest(server[audioId], local);
      plays[audioId] = merged;
      if (
        merged.positionSeconds !== server[audioId]?.positionSeconds ||
        merged.finished !== server[audioId].finished
      ) {
        unsent.push(audioId);
      }
    }
    return { plays, unsent };
  });
  // Vị trí đổi liên tục khi phát nên giữ trong ref; state chỉ cập nhật lúc bắt đầu, dừng, nghe hết
  const playsRef = useRef<AudioPlays>(initial.plays);
  const unsent = useRef(new Set(initial.unsent));
  const [plays, setPlays] = useState<AudioPlays>(initial.plays);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const merge = useCallback(
    (audioId: string, play: AudioPlay): AudioPlay => {
      const merged = furthest(playsRef.current[audioId], play);
      playsRef.current = { ...playsRef.current, [audioId]: merged };
      savePlays(attemptId, playsRef.current);
      return merged;
    },
    [attemptId],
  );

  const send = useCallback(
    async (audioId: string): Promise<void> => {
      const play = playsRef.current[audioId] ?? NOT_PLAYED;
      // Bỏ khỏi hàng đợi trước khi gửi: vị trí ghi thêm trong lúc chờ sẽ tự xếp lại
      unsent.current.delete(audioId);
      try {
        const { data } = await savePlay({
          id: attemptId,
          audioId,
          saveAudioPlayDto: {
            positionSeconds: Math.round(play.positionSeconds * 100) / 100,
            finished: play.finished,
          },
        }).unwrap();
        merge(audioId, data);
      } catch (cause) {
        // Lỗi tạm thời: lần sau gửi lại. Lỗi khác (bài đã đóng): useAnswerSync lo chuyển trang
        if (isTemporaryError(toApiError(cause))) unsent.current.add(audioId);
      }
    },
    [attemptId, merge, savePlay],
  );

  const start = useCallback(
    async (audioId: string, positionSeconds: number): Promise<AudioPlay> => {
      setPlayingId(audioId);
      merge(audioId, { positionSeconds, finished: false });
      await send(audioId);
      return playsRef.current[audioId];
    },
    [merge, send],
  );

  const record = useCallback(
    (audioId: string, positionSeconds: number) => {
      merge(audioId, { positionSeconds, finished: false });
      unsent.current.add(audioId);
    },
    [merge],
  );

  const stop = useCallback(
    (audioId: string, finished: boolean) => {
      merge(audioId, { positionSeconds: 0, finished });
      setPlays(playsRef.current);
      setPlayingId((current) => (current === audioId ? null : current));
      void send(audioId);
    },
    [merge, send],
  );

  useEffect(() => {
    if (!enabled) return;
    const flush = () => {
      for (const audioId of [...unsent.current]) void send(audioId);
    };
    const timer = window.setInterval(flush, SYNC_MS);
    window.addEventListener('online', flush);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', flush);
    };
  }, [enabled, send]);

  return useMemo(
    () => (enabled ? { plays, playingId, halted, start, record, stop } : null),
    [enabled, plays, playingId, halted, start, record, stop],
  );
}

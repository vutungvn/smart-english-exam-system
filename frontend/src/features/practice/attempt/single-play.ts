import { createContext } from 'react';
import type { AttemptAudioPlayItem } from '@/api/generated';

/** Đã nghe tới đâu của một audio */
export type AudioPlay = Pick<AttemptAudioPlayItem, 'positionSeconds' | 'finished'>;
export type AudioPlays = Record<string, AudioPlay>;

/** Ghép hai bản (máy này và server): giữ vị trí xa nhất, đã nghe hết thì không đổi lại */
export function furthest(a: AudioPlay | undefined, b: AudioPlay): AudioPlay {
  return {
    positionSeconds: Math.max(a?.positionSeconds ?? 0, b.positionSeconds),
    finished: (a?.finished ?? false) || b.finished,
  };
}

export interface SinglePlay {
  plays: AudioPlays;
  /** Audio đang phát; có thì khóa các audio khác và khóa chuyển Part */
  playingId: string | null;
  /** Hết giờ hoặc đang nộp bài: dừng phát */
  halted: boolean;
  /** Bắt đầu phát; trả về vị trí xa nhất server biết (có thể đã nghe ở tab khác) */
  start: (audioId: string, positionSeconds: number) => Promise<AudioPlay>;
  /** Ghi vị trí trong lúc phát */
  record: (audioId: string, positionSeconds: number) => void;
  /** Dừng giữa chừng (rời trang, hệ điều hành dừng) hoặc nghe hết */
  stop: (audioId: string, finished: boolean) => void;
}

/** null: không giới hạn lượt nghe (luyện theo Part, bộ luyện tập AI, đề chấm %) */
export const SinglePlayContext = createContext<SinglePlay | null>(null);

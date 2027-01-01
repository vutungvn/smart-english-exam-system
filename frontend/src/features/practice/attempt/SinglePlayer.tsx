import { useEffect, useRef, useState } from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { useTranslation } from '@/i18n';
import type { SinglePlay } from './single-play';

/** Chừa một chút cuối tệp: gọi play() khi đang đứng đúng cuối thì trình duyệt phát lại từ đầu */
const END_GAP_SECONDS = 0.2;
/** Lệch hơn mức này mới coi là tua lùi (timeupdate và currentTime lệch nhau vài phần trăm giây) */
const SEEK_TOLERANCE_SECONDS = 0.5;

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

interface SinglePlayerProps {
  audioId: string;
  src: string;
  control: SinglePlay;
}

/**
 * Trình phát Listening của đề full test: bấm phát một lần, không tạm dừng, không tua. Bị ngắt giữa
 * chừng (tải lại trang, phím trên tai nghe) thì nghe tiếp từ chỗ dừng; nghe hết thì trình phát vẫn
 * hiện nhưng khóa mọi nút
 */
export function SinglePlayer({ audioId, src, control }: SinglePlayerProps) {
  const { t } = useTranslation();
  const { plays, playingId, halted, start, record, stop } = control;
  const audioRef = useRef<HTMLAudioElement>(null);
  const saved = plays[audioId];
  const finished = saved?.finished ?? false;
  // Giây xa nhất đã nghe trong lần mở này: chặn tua lùi bằng phím media
  const reached = useRef(saved?.positionSeconds ?? 0);
  const [current, setCurrent] = useState(saved?.positionSeconds ?? 0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);
  const playing = playingId === audioId;
  const busy = playingId !== null && !playing;

  // Rời trang khi đang phát: dừng hẳn, mở khóa và giữ vị trí để lần sau nghe tiếp
  const active = useRef(false);
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
      if (active.current) {
        active.current = false;
        stop(audioId, false);
      }
    };
  }, [audioId, stop]);

  useEffect(() => {
    if (halted) audioRef.current?.pause();
  }, [halted]);

  const seekToReached = (audio: HTMLAudioElement) => {
    const end = Number.isFinite(audio.duration) ? audio.duration - END_GAP_SECONDS : Infinity;
    audio.currentTime = Math.max(0, Math.min(reached.current, end));
  };

  const play = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    setFailed(false);
    seekToReached(audio);
    try {
      await audio.play();
    } catch (cause) {
      // AbortError: chính trình phát vừa dừng (hết giờ, đã nghe hết ở tab khác), không phải lỗi
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      fail(audio);
    }
  };

  // Cả nút Phát lẫn phím media đều đi qua đây
  const onPlay = async (audio: HTMLAudioElement) => {
    if (halted || busy || finished) {
      audio.pause();
      return;
    }
    if (active.current) return;
    active.current = true;
    const known = await start(audioId, reached.current);
    if (!active.current) return;
    // Đã nghe xa hơn ở tab hoặc máy khác
    if (known.finished) {
      end(audio, true);
    } else if (known.positionSeconds > audio.currentTime + SEEK_TOLERANCE_SECONDS) {
      reached.current = known.positionSeconds;
      seekToReached(audio);
    }
  };

  const end = (audio: HTMLAudioElement, done: boolean) => {
    if (!active.current) return;
    active.current = false;
    audio.pause();
    stop(audioId, done);
  };

  // Trình duyệt không cho phát hoặc tệp lỗi: mở khóa, giữ vị trí, bấm lại được
  const fail = (audio: HTMLAudioElement) => {
    end(audio, false);
    setFailed(true);
  };

  const onTimeUpdate = (audio: HTMLAudioElement) => {
    if (!active.current || audio.currentTime <= reached.current) return;
    reached.current = audio.currentTime;
    setCurrent(audio.currentTime);
    record(audioId, audio.currentTime);
  };

  const resumed = !finished && !playing && reachedLabel(saved?.positionSeconds);
  // Nghe hết: thanh tiến độ luôn đầy, kể cả khi vừa tải lại trang
  const shown = finished ? duration : current;
  const progress = finished ? 100 : duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
  const note = failed
    ? t('Không phát được âm thanh. Bấm phát để thử lại, bạn chưa mất lượt nghe.')
    : playing
      ? t('Đang phát, không tạm dừng hay tua được. Nghe hết mới chuyển Part được.')
      : busy
        ? t('Đang phát âm thanh khác, chờ nghe hết.')
        : resumed
          ? t('Bị ngắt giữa chừng, bấm để nghe tiếp phần còn lại.')
          : t('Chỉ nghe 1 lần, không tạm dừng, không tua.');

  return (
    <div onContextMenu={(event) => event.preventDefault()}>
      <div
        role="group"
        aria-label={t('Trình phát âm thanh')}
        className="flex h-13.5 w-full items-center gap-3 rounded-full bg-background px-2 select-none"
      >
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
          onDurationChange={(event) => setDuration(event.currentTarget.duration)}
          onPlay={(event) => void onPlay(event.currentTarget)}
          onTimeUpdate={(event) => onTimeUpdate(event.currentTarget)}
          onSeeking={(event) => {
            const audio = event.currentTarget;
            if (active.current && audio.currentTime < reached.current - SEEK_TOLERANCE_SECONDS) {
              seekToReached(audio);
            }
          }}
          // Nghe hết cũng bắn pause trước ended: để onEnded xử lý
          onPause={(event) => {
            if (!event.currentTarget.ended) end(event.currentTarget, false);
          }}
          onError={(event) => fail(event.currentTarget)}
          onEnded={(event) => end(event.currentTarget, true)}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
        />

        <button
          type="button"
          onClick={() => void play()}
          disabled={finished || playing || busy || halted}
          aria-label={finished ? t('Đã nghe') : resumed ? t('Nghe tiếp') : t('Phát')}
          className="flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-white shadow-sm transition-colors outline-none hover:bg-brand focus-visible:ring-3 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Play className="size-4 fill-current" />
          {resumed && t('Nghe tiếp')}
        </button>

        <div
          role="progressbar"
          aria-label={t('Vị trí phát')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-navy-muted"
        >
          <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
        </div>

        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatTime(shown)} / {formatTime(duration)}
        </span>

        <button
          type="button"
          onClick={() => {
            if (audioRef.current) audioRef.current.muted = !audioRef.current.muted;
          }}
          disabled={finished}
          aria-label={muted ? t('Bật tiếng') : t('Tắt tiếng')}
          className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-primary/30 disabled:pointer-events-none disabled:opacity-50"
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
      </div>
      {!finished && (
        <p role={failed ? 'alert' : undefined} className="mt-2 px-2 text-xs text-subtle">
          {note}
        </p>
      )}
    </div>
  );
}

/** Đã nghe được một đoạn (bấm phát rồi bị ngắt ngay từ giây đầu thì coi như chưa nghe) */
function reachedLabel(positionSeconds: number | undefined): boolean {
  return (positionSeconds ?? 0) > 0;
}

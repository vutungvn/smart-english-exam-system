import { useContext } from 'react';
import { QuestionMedia } from '@/components/QuestionMedia';
import { SinglePlayer } from './SinglePlayer';
import { SinglePlayContext } from './single-play';

interface AttemptAudioProps {
  /** examQuestionId (audio của câu) hoặc id nhóm câu (audio dùng chung) */
  audioId: string;
  url: string;
  label?: string;
}

/** Audio trong màn làm bài: đề full test chỉ nghe 1 lần, còn lại dùng trình phát thường */
export function AttemptAudio({ audioId, url, label }: AttemptAudioProps) {
  const control = useContext(SinglePlayContext);
  return (
    <QuestionMedia
      kind="audio"
      url={url}
      label={label}
      renderPlayer={
        control
          ? (src) => <SinglePlayer key={audioId} audioId={audioId} src={src} control={control} />
          : undefined
      }
    />
  );
}

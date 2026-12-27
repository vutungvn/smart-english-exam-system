import { Lock } from 'lucide-react';
import type { ContentLock } from '@/api/generated';
import { useTranslation } from '@/i18n';

interface ContentLockNoticeProps {
  lock: ContentLock;
  /** Nhóm câu chỉ khóa đoạn văn, âm thanh, hình ảnh */
  target: 'question' | 'group';
  /** Nhóm Listening: lời thoại chỉ hiện ở màn xem lại nên vẫn sửa được */
  transcript?: boolean;
}

/** Câu, nhóm đang được làm bài (D29): giải thích vì sao một số ô bị khóa và cách sửa */
export function ContentLockNotice({ lock, target, transcript = false }: ContentLockNoticeProps) {
  const { t } = useTranslation();
  const editable =
    target === 'question'
      ? t('giải thích, câu trả lời mẫu, chủ đề, độ khó, trạng thái')
      : t('{{value}}chủ đề, trạng thái', { value: transcript ? `${t('lời thoại,')} ` : '' });
  const exams = lock.exams.map((exam) => `«${exam.title}»`).join(', ');
  const noun = target === 'question' ? t('Câu hỏi') : t('Nhóm câu');
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-on-warning-soft"
    >
      <Lock className="mt-0.5 size-4 shrink-0 text-on-warning-soft" />
      <div className="min-w-0 space-y-1">
        <p className="font-semibold">
          {lock.reason === 'PUBLISHED_EXAM'
            ? t('{{noun}} đang nằm trong đề đã xuất bản {{exams}}.', { noun, exams })
            : t('Đang có học viên làm đề {{exams}} có {{value}} này.', {
                exams,
                value: target === 'question' ? t('câu') : t('nhóm'),
              })}
        </p>
        <p>
          {t(
            'Để bài làm của học viên không bị đổi giữa chừng, chỉ sửa được {{editable}}; các ô mờ bị khóa.',
            { editable },
          )}
        </p>
        <p className="text-on-warning-soft">
          {lock.reason === 'PUBLISHED_EXAM'
            ? t('Muốn sửa nội dung: gỡ xuất bản đề, chờ các bài đang làm nộp xong rồi sửa.')
            : t('Các bài này tự nộp khi hết giờ; sau đó sửa được bình thường.')}
        </p>
      </div>
    </div>
  );
}

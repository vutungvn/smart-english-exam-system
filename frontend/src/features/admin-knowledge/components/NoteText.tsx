import { Fragment } from 'react';
import { cn } from '@/lib/utils';

/** Nội dung ghi chú: giữ nguyên xuống dòng, chỉ hỗ trợ **chữ đậm** (dựng thành phần tử, không chèn HTML) */
export function NoteText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn('text-sm leading-relaxed break-words whitespace-pre-line', className)}>
      {text.split(/\*\*(.+?)\*\*/g).map((piece, index) => (
        // split theo nhóm bắt: phần tử ở vị trí lẻ là chữ nằm giữa hai cặp dấu **
        <Fragment key={index}>{index % 2 === 1 ? <strong>{piece}</strong> : piece}</Fragment>
      ))}
    </div>
  );
}

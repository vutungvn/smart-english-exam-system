interface TypedTextProps {
  text: string;
  /** Chờ bao lâu (ms) rồi mới hiện chữ đầu tiên */
  delay?: number;
}

export const TYPE_SPEED = 22; // ms mỗi chữ cái

/**
 * Chữ hiện lần lượt như đang gõ. Chữ chưa hiện vẫn chiếm chỗ nên khung không bị giật; trình đọc màn
 * hình đọc cả câu một lần. Người dùng chọn giảm chuyển động thì hiện ngay.
 */
export function TypedText({ text, delay = 0 }: TypedTextProps) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {Array.from(text.normalize('NFC')).map((char, index) => (
          <span
            key={index}
            style={{ animationDelay: `${delay + index * TYPE_SPEED}ms` }}
            className="motion-safe:animate-in motion-safe:duration-150 motion-safe:fade-in motion-safe:fill-mode-both"
          >
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

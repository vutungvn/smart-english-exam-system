import { memo } from 'react';
import Markdown, { type Components } from 'react-markdown';
import { cn } from '@/lib/utils';

/**
 * Chỉ dựng các thẻ định dạng chữ. Liên kết, ảnh bị bỏ (giữ chữ bên trong), HTML trong nội dung hiện
 * nguyên dạng chữ, nên câu trả lời của AI không chèn được gì vào trang
 */
const ALLOWED = [
  'p', 'strong', 'em', 'del', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'br', 'hr',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
]; // prettier-ignore

const heading = 'mt-3 font-bold first:mt-0';
const components: Components = {
  h1: ({ children }) => <p className={heading}>{children}</p>,
  h2: ({ children }) => <p className={heading}>{children}</p>,
  h3: ({ children }) => <p className={heading}>{children}</p>,
  h4: ({ children }) => <p className={heading}>{children}</p>,
  h5: ({ children }) => <p className={heading}>{children}</p>,
  h6: ({ children }) => <p className={heading}>{children}</p>,
  p: ({ children }) => <p className="mt-2 whitespace-pre-line first:mt-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-subtle first:mt-0">{children}</ul>
  ),
  ol: ({ children, start }) => (
    <ol start={start} className="mt-2 list-decimal space-y-1 pl-5 marker:text-subtle first:mt-0">
      {children}
    </ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mt-2 border-l-3 border-primary/30 pl-3 first:mt-0">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="rounded bg-accent px-1 py-0.5 font-sans font-medium">{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="mt-2 font-sans whitespace-pre-wrap first:mt-0">{children}</pre>
  ),
  hr: () => <hr className="my-3 border-border" />,
};

/** Memo: khi chữ đang chạy chỉ tin cuối phải dựng lại */
export const ChatMarkdown = memo(function ChatMarkdown({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <div className={cn('leading-relaxed wrap-anywhere', className)}>
      <Markdown allowedElements={ALLOWED} unwrapDisallowed components={components}>
        {text}
      </Markdown>
    </div>
  );
});

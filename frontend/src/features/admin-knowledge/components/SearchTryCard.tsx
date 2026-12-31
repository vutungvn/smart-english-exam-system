import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { SearchCheck } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useSearchKnowledgeMutation } from '@/api/generated';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/features/question-bank/form/styles';
import { cn } from '@/lib/utils';
import { formatSimilarity, notePath } from '../labels';
import { NoteText } from './NoteText';
import { useTranslation } from '@/i18n';

const MIN_LENGTH = 2;
const MAX_LENGTH = 1000;

/** Ô thử tìm kiếm: xem chatbot sẽ lấy ghi chú nào cho một câu hỏi, không gọi AI trả lời */
export function SearchTryCard() {
  const { t } = useTranslation();
  const [question, setQuestion] = useState('');
  const [search, { data, error, isLoading }] = useSearchKnowledgeMutation();
  const result = data?.data;
  const text = question.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.length >= MIN_LENGTH && !isLoading) void search({ question: text });
  };

  return (
    <section className="surface-card p-5">
      <h2 className="flex items-center gap-2 font-bold text-foreground">
        <SearchCheck className="size-5 text-primary" />
        {t('Thử tìm kiếm')}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t(
          'Gõ câu hỏi như học viên để xem chatbot sẽ lấy ghi chú nào. Mỗi lần thử tốn 1 lượt tạo vector.',
        )}
      </p>

      <form onSubmit={submit} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          aria-label={t('Câu hỏi thử')}
          value={question}
          maxLength={MAX_LENGTH}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={t('Ví dụ: Khi nào dùng despite và although?')}
          className={cn(inputClass, 'sm:flex-1')}
        />
        <Button
          type="submit"
          disabled={text.length < MIN_LENGTH || isLoading}
          className="h-11 rounded-xl px-5 font-semibold"
        >
          {isLoading ? t('Đang tìm…') : t('Tìm thử')}
        </Button>
      </form>

      <div aria-live="polite" className={cn('mt-4 space-y-3', isLoading && 'opacity-60')}>
        {error && <FormAlert message={toApiError(error).message} />}
        {!error && result && !result.hits.some((hit) => hit.relevant) && (
          <p className="rounded-2xl bg-warning-soft px-4 py-3 text-sm text-on-warning-soft">
            {t(
              'Chưa có ghi chú phù hợp, chatbot sẽ trả lời bằng kiến thức chung. Nếu câu này hay được hỏi, hãy thêm một ghi chú.',
            )}
          </p>
        )}
        {!error && result && result.hits.length > 0 && (
          <>
            <ol className="space-y-2">
              {result.hits.map((hit, index) => (
                <li
                  key={index}
                  className={cn(
                    'rounded-2xl border border-border p-4',
                    !hit.relevant && 'bg-surface-low opacity-60',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to={notePath(hit.noteId)}
                      className="font-semibold text-foreground hover:text-brand"
                    >
                      {hit.title}
                    </Link>
                    <span
                      className={cn(
                        'shrink-0 text-sm font-bold tabular-nums',
                        hit.relevant ? 'text-success' : 'text-subtle',
                      )}
                    >
                      {formatSimilarity(hit.similarity)}
                    </span>
                  </div>
                  {!hit.relevant && (
                    <p className="text-xs font-medium text-muted-foreground">
                      {t('Dưới ngưỡng, chatbot không dùng')}
                    </p>
                  )}
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-primary">
                      {t('Xem đoạn khớp')}
                    </summary>
                    <NoteText text={hit.content} className="mt-2 text-muted-foreground" />
                  </details>
                </li>
              ))}
            </ol>
            <p className="text-xs text-subtle">
              {t('Ngưỡng liên quan: {{minSimilarity}}. Chỉ tìm trong ghi chú đang sẵn sàng.', {
                minSimilarity: formatSimilarity(result.minSimilarity),
              })}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

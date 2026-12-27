import { useGetKnowledgeStatsQuery } from '@/api/generated';
import { useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

const format = (value: number) => value.toLocaleString(currentLocale());

/** Số liệu chung của kho; phụ trợ nên tải lỗi thì ẩn, danh sách bên dưới vẫn dùng được */
export function KnowledgeStatCards({ pollingInterval }: { pollingInterval: number }) {
  const { t } = useTranslation();
  const { data, isLoading } = useGetKnowledgeStatsQuery(undefined, {
    pollingInterval,
    refetchOnMountOrArgChange: true,
  });
  if (isLoading) {
    return <div aria-hidden className="h-24 animate-pulse rounded-2xl bg-border/60" />;
  }
  if (!data) return null;

  const { notes, ready, processing, failed, disabled, explanations } = data.data;
  const waiting = [
    processing > 0 && t('{{processing}} đang xử lý', { processing: format(processing) }),
    failed > 0 && t('{{failed}} lỗi', { failed: format(failed) }),
    disabled > 0 && t('{{disabled}} đã tắt', { disabled: format(disabled) }),
  ].filter(Boolean);
  const cards = [
    { label: t('Ghi chú'), value: notes, note: t('Mọi học viên dùng được') },
    { label: t('Ghi chú sẵn sàng'), value: ready, note: waiting.join(' · ') || t('Đã xử lý hết') },
    {
      label: t('Lời giải thích câu hỏi'),
      value: explanations,
      note: t('Tự lấy từ ngân hàng câu hỏi, chỉ dùng cho học viên đã nộp bài có câu đó'),
    },
  ];
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {cards.map((card) => (
        <div key={card.label} className="rounded-2xl bg-card p-4 shadow-card">
          <dt className="text-xs font-semibold text-subtle">{card.label}</dt>
          <dd className="mt-1 text-2xl font-bold text-foreground tabular-nums">
            {format(card.value)}
          </dd>
          <dd className="mt-1 text-xs text-muted-foreground">{card.note}</dd>
        </div>
      ))}
    </dl>
  );
}

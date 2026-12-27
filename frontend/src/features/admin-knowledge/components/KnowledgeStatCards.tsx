import { useGetKnowledgeStatsQuery } from '@/api/generated';

const format = (value: number) => value.toLocaleString('vi-VN');

/** Số liệu chung của kho; phụ trợ nên tải lỗi thì ẩn, danh sách bên dưới vẫn dùng được */
export function KnowledgeStatCards({ pollingInterval }: { pollingInterval: number }) {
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
    processing > 0 && `${format(processing)} đang xử lý`,
    failed > 0 && `${format(failed)} lỗi`,
    disabled > 0 && `${format(disabled)} đã tắt`,
  ].filter(Boolean);
  const cards = [
    { label: 'Ghi chú', value: notes, note: 'Mọi học viên dùng được' },
    { label: 'Ghi chú sẵn sàng', value: ready, note: waiting.join(' · ') || 'Đã xử lý hết' },
    {
      label: 'Lời giải thích câu hỏi',
      value: explanations,
      note: 'Tự lấy từ ngân hàng câu hỏi, chỉ dùng cho học viên đã nộp bài có câu đó',
    },
  ];
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {cards.map((card) => (
        <div key={card.label} className="rounded-2xl bg-white p-4 shadow-card">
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

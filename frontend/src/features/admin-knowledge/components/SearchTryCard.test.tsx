import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { useSearchKnowledgeMutation, type KnowledgeSearchHit } from '@/api/generated';
import { SearchTryCard } from './SearchTryCard';

vi.mock('@/api/generated', () => ({ useSearchKnowledgeMutation: vi.fn() }));

function show(state: { hits?: KnowledgeSearchHit[]; error?: unknown }) {
  const data = state.hits && { data: { minSimilarity: 0.64, hits: state.hits } };
  vi.mocked(useSearchKnowledgeMutation).mockReturnValue([
    vi.fn(),
    { data, error: state.error, isLoading: false },
  ] as unknown as ReturnType<typeof useSearchKnowledgeMutation>);
  render(
    <MemoryRouter>
      <SearchTryCard />
    </MemoryRouter>,
  );
}
const hit = (overrides: Partial<KnowledgeSearchHit>): KnowledgeSearchHit => ({
  noteId: 'n1',
  title: 'Mạo từ',
  content: 'Dùng **an** trước nguyên âm',
  similarity: 0.786,
  relevant: true,
  ...overrides,
});

describe('SearchTryCard', () => {
  it('hiện mức liên quan, đánh dấu bài dưới ngưỡng, in đậm đúng chỗ', () => {
    show({ hits: [hit({}), hit({ title: 'Bài khác', similarity: 0.5, relevant: false })] });
    expect(screen.getByText('79%')).toBeTruthy();
    expect(screen.getAllByText('Dưới ngưỡng, chatbot không dùng')).toHaveLength(1);
    expect(screen.getAllByText('an')[0].tagName).toBe('STRONG');
    expect(screen.queryByText(/Chưa có ghi chú phù hợp/)).toBeNull();
  });

  it('không có bài nào đạt ngưỡng thì gợi ý thêm ghi chú', () => {
    show({ hits: [hit({ similarity: 0.5, relevant: false })] });
    expect(screen.getByText(/Chưa có ghi chú phù hợp/)).toBeTruthy();
  });

  it('hết lượt thì hiện lý do server trả về', () => {
    const message = 'Đã dùng hết lượt tạo vector hôm nay';
    show({
      error: {
        status: 503,
        data: { success: false, status: 503, error: { code: 'AI_UNAVAILABLE', message } },
      },
    });
    expect(screen.getByRole('alert').textContent).toContain(message);
  });
});

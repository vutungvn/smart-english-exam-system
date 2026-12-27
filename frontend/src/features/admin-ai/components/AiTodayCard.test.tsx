import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGetAiTodayQuery, type AiTodayStats } from '@/api/generated';
import { AiTodayCard } from './AiTodayCard';

vi.mock('@/api/generated', () => ({ useGetAiTodayQuery: vi.fn() }));

function mockToday(overrides: Partial<AiTodayStats> = {}) {
  const today: AiTodayStats = {
    used: 10,
    budget: 1000,
    explanationUsed: 10,
    explanationCap: 700,
    analysisUsed: 0,
    chatUsed: 0,
    swGradingUsed: 0,
    swGradingReserved: 300,
    embeddingUsed: 422,
    embeddingLimit: 900,
    resetAt: '2026-12-28T08:00:00.000Z',
    simulated: false,
    ...overrides,
  };
  vi.mocked(useGetAiTodayQuery).mockReturnValue({
    data: { data: today },
    isLoading: false,
  } as unknown as ReturnType<typeof useGetAiTodayQuery>);
}

describe('AiTodayCard', () => {
  beforeEach(() => mockToday());

  it('lượt tạo vector có thanh riêng, không cộng vào tổng lượt', () => {
    render(<AiTodayCard />);
    const total = screen.getByRole('meter', { name: 'Tổng lượt AI đã dùng hôm nay' });
    const embedding = screen.getByRole('meter', { name: 'Số đoạn đã tạo vector hôm nay' });
    expect(total.getAttribute('aria-valuenow')).toBe('10');
    expect(embedding.getAttribute('aria-valuenow')).toBe('422');
    expect(embedding.getAttribute('aria-valuemax')).toBe('900');
  });

  it('lượt trợ giảng hiện riêng một ô', () => {
    mockToday({ used: 47, chatUsed: 37 });
    render(<AiTodayCard />);
    expect(screen.getByText('Trợ giảng AI')).toBeTruthy();
    expect(screen.getByText('37')).toBeTruthy();
  });

  it('hết lượt tạo vector thì báo sẽ tự làm tiếp', () => {
    mockToday({ embeddingUsed: 900 });
    render(<AiTodayCard />);
    expect(screen.getByText(/tự làm tiếp sau giờ làm mới/)).toBeTruthy();
  });
});

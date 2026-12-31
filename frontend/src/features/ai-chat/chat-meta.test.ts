import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatConversationDetail, Skill } from '@/api/generated';
import { newClientId, plainText, quotaText, suggestionsFor } from './chat-meta';

const about = (skill: Skill, answeredWrong = false, part = 2): ChatConversationDetail => ({
  id: 'c1',
  title: null,
  question: { attemptId: 'a', examQuestionId: 'q', skill, part },
  locked: false,
  createdAt: '2026-12-27T00:00:00Z',
  lastMessageAt: null,
  questionNumber: 1,
  answeredWrong,
});

afterEach(() => vi.unstubAllGlobals());

describe('suggestionsFor', () => {
  it('theo ngữ cảnh: hỏi chung, câu sai, câu đúng hoặc bỏ trống, bài nói và viết', () => {
    expect(suggestionsFor(null)[0]).toContain('despite');
    expect(suggestionsFor(about('READING', true))[0]).toBe('Vì sao mình sai câu này?');
    expect(suggestionsFor(about('LISTENING'))[0]).toBe('Vì sao đáp án này đúng?');
    for (const skill of ['SPEAKING', 'WRITING'] as const) {
      expect(suggestionsFor(about(skill))).toContain('Viết lại giúp mình cho tốt hơn');
    }
    expect(suggestionsFor(about('SPEAKING', false, 1)).join()).toContain('ngắt nghỉ');
  });
});

describe('quotaText', () => {
  it('số lượt còn lại; hết lượt thì báo giờ có lượt mới', () => {
    const quota = { limit: 30, used: 3, remaining: 27, resetAt: '2026-12-28T00:00:00Z' };
    expect(quotaText(quota)).toBe('Còn 27/30 lượt hôm nay');
    expect(quotaText({ ...quota, remaining: 0 })).toMatch(/^Hết lượt hôm nay, .* \d{2}:\d{2}$/);
  });
});

describe('plainText', () => {
  it('bỏ dấu Markdown khi sao chép', () => {
    expect(plainText('> **Despite** + *noun*\n- 2 * 3 = 6')).toBe('Despite + noun\n• 2 * 3 = 6');
  });
});

describe('newClientId', () => {
  it('vẫn ra UUID v4 khi trình duyệt không có crypto.randomUUID', () => {
    const { getRandomValues } = crypto;
    vi.stubGlobal('crypto', { getRandomValues: getRandomValues.bind(crypto) });
    expect(newClientId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

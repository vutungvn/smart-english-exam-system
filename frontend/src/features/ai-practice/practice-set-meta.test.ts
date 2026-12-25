import { describe, expect, it } from 'vitest';
import type {
  PracticeDailyQuota,
  PracticeSetItem,
  PracticeSuggestion,
  PracticeTopicOption,
} from '@/api/generated';
import {
  createBlock,
  filterTopics,
  initialTopics,
  lastScore,
  practiceNowPath,
  toggleTopic,
} from './practice-set-meta';

function topic(topicId: string, name: string): PracticeTopicOption {
  return {
    topicId,
    name,
    skill: 'READING',
    parts: [5],
    activeQuestions: 20,
    unseenQuestions: 20,
    accuracy: null,
    total: 0,
    assessment: null,
    severity: null,
  };
}

function suggestion(topicId: string): PracticeSuggestion {
  return { ...topic(topicId, topicId), reason: 'WEAK' };
}

function set(overrides: Partial<PracticeSetItem> = {}): PracticeSetItem {
  return {
    id: 'set-1',
    title: 'Luyện tập: Part 5 – Từ loại',
    createdAt: '2026-12-24T01:00:00.000Z',
    questionCount: 10,
    skills: ['READING'],
    status: 'IN_PROGRESS',
    inProgressAttemptId: 'attempt-1',
    attemptCount: 0,
    lastResult: null,
    ...overrides,
  };
}

const QUOTA: PracticeDailyQuota = {
  limit: 10,
  used: 2,
  remaining: 8,
  resetAt: '2026-12-24T17:00:00.000Z',
};

describe('practiceNowPath', () => {
  it('chủ đề Listening/Reading mở trang tạo bộ chọn sẵn chủ đề', () => {
    expect(practiceNowPath({ skill: 'READING', topicId: 't1' }, true)).toBe(
      '/app/ai-practice/new?topic=t1',
    );
    expect(practiceNowPath({ skill: 'LISTENING', topicId: 't2' }, true)).toBe(
      '/app/ai-practice/new?topic=t2',
    );
  });

  it('không có quyền tạo bộ, dạng câu hoặc Speaking/Writing thì mở danh sách đề theo kỹ năng', () => {
    expect(practiceNowPath({ skill: 'READING', topicId: 't1' }, false)).toBe(
      '/app/exams?skill=READING',
    );
    expect(practiceNowPath({ skill: 'READING', topicId: null }, true)).toBe(
      '/app/exams?skill=READING',
    );
    expect(practiceNowPath({ skill: 'WRITING', topicId: 't3' }, true)).toBe(
      '/app/exams?skill=WRITING',
    );
  });
});

describe('initialTopics', () => {
  const rec = {
    topics: [topic('t1', 'Từ loại'), topic('t2', 'Thì động từ')],
    suggestions: [suggestion('t2')],
  };

  it('ưu tiên chủ đề trên đường dẫn', () => {
    expect(initialTopics(rec, 't1')).toEqual(['t1']);
  });

  it('chủ đề trên đường dẫn không chọn được thì lấy gợi ý đầu tiên', () => {
    expect(initialTopics(rec, 'khong-co')).toEqual(['t2']);
    expect(initialTopics(rec, null)).toEqual(['t2']);
  });

  it('không có gợi ý thì không chọn sẵn', () => {
    expect(initialTopics({ ...rec, suggestions: [] }, null)).toEqual([]);
  });
});

describe('toggleTopic', () => {
  it('thêm và bỏ chủ đề', () => {
    expect(toggleTopic(['a'], 'b', 3)).toEqual(['a', 'b']);
    expect(toggleTopic(['a', 'b'], 'a', 3)).toEqual(['b']);
  });

  it('đủ 3 chủ đề thì không thêm, vẫn bỏ được', () => {
    expect(toggleTopic(['a', 'b', 'c'], 'd', 3)).toEqual(['a', 'b', 'c']);
    expect(toggleTopic(['a', 'b', 'c'], 'c', 3)).toEqual(['a', 'b']);
  });
});

describe('createBlock', () => {
  it('đang có bộ dở thì chặn bằng bộ đó', () => {
    const unfinished = set();
    expect(createBlock({ unfinished, quota: QUOTA })).toEqual({
      kind: 'UNFINISHED',
      set: unfinished,
    });
  });

  it('hết lượt trong ngày thì chặn kèm giới hạn', () => {
    expect(createBlock({ unfinished: null, quota: { ...QUOTA, used: 10, remaining: 0 } })).toEqual({
      kind: 'LIMIT',
      limit: 10,
      resetAt: QUOTA.resetAt,
    });
  });

  it('còn lượt và không có bộ dở thì tạo được', () => {
    expect(createBlock({ unfinished: null, quota: QUOTA })).toBeNull();
  });
});

describe('filterTopics', () => {
  const topics = [topic('t1', 'Từ loại'), topic('t2', 'Đọc hiểu email'), topic('t3', 'Thì')];

  it('không phân biệt hoa thường, dấu', () => {
    expect(filterTopics(topics, 'tu loai').map((t) => t.topicId)).toEqual(['t1']);
    expect(filterTopics(topics, 'DOC HIEU').map((t) => t.topicId)).toEqual(['t2']);
  });

  it('từ khóa rỗng trả mọi chủ đề', () => {
    expect(filterTopics(topics, '   ')).toHaveLength(3);
  });
});

describe('lastScore', () => {
  const result = { attemptId: 'a', submittedAt: '2026-12-24T02:00:00.000Z', correctCount: 8 };

  it('hiện % lần nộp gần nhất', () => {
    expect(lastScore({ lastResult: { ...result, scaledScore: 80 } })).toBe('80%');
    expect(lastScore({ lastResult: { ...result, scaledScore: 66.667 } })).toBe('66.7%');
  });

  it('chưa nộp thì null', () => {
    expect(lastScore({ lastResult: null })).toBeNull();
    expect(lastScore({ lastResult: { ...result, scaledScore: null } })).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { mergeHits, type KnowledgeHit } from './knowledge-search.service.js';

const hit = (noteId: string, content: string, similarity: number): KnowledgeHit => ({
  source: 'NOTE',
  noteId,
  questionId: null,
  title: noteId,
  content,
  similarity,
});

describe('mergeHits', () => {
  it('đoạn có ở hai lần tìm chỉ giữ một, lấy mức liên quan cao nhất', () => {
    const merged = mergeHits([[hit('a', '1', 0.5)], [hit('a', '1', 0.8), hit('b', '1', 0.6)]]);
    expect(merged.map(({ noteId, similarity }) => [noteId, similarity])).toEqual([
      ['a', 0.8],
      ['b', 0.6],
    ]);
  });

  it('mỗi tài liệu tối đa 2 đoạn, tổng cộng tối đa 4 đoạn', () => {
    const merged = mergeHits([
      [hit('a', '1', 0.9), hit('a', '2', 0.8), hit('b', '1', 0.5)],
      [hit('a', '3', 0.7), hit('c', '1', 0.6), hit('d', '1', 0.4)],
    ]);
    expect(merged.map(({ noteId, content }) => noteId + content)).toEqual(['a1', 'a2', 'c1', 'b1']);
  });
});

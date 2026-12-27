import { describe, expect, it } from 'vitest';
import { KnowledgeSource, Skill } from '../../generated/prisma/enums.js';
import {
  explanationChunk,
  planSync,
  type ExplainedQuestion,
  type KnowledgeChunkDraft,
} from './knowledge-chunk.js';

const question = (overrides: Partial<ExplainedQuestion> = {}): ExplainedQuestion => ({
  id: 'q1',
  skill: Skill.READING,
  part: 5,
  content: 'It was a very ------- decision.',
  explanation: 'Đứng trước danh từ cần tính từ.',
  topic: { name: 'Từ loại' },
  options: [
    { label: 'A', content: 'wise', isCorrect: true },
    { label: 'B', content: 'wisely', isCorrect: false },
  ],
  ...overrides,
});

const draftOf = (overrides: Partial<ExplainedQuestion> = {}): KnowledgeChunkDraft => {
  const draft = explanationChunk(question(overrides));
  if (!draft) throw new Error('Câu mẫu phải có giải thích');
  return draft;
};

describe('explanationChunk', () => {
  it('ghép câu hỏi, phương án, đáp án đúng và lời giải thích', () => {
    const draft = draftOf();
    expect(draft).toMatchObject({
      source: KnowledgeSource.EXPLANATION,
      sourceKey: 'question:q1',
      questionId: 'q1',
    });
    expect(draft.title).toContain('Từ loại');
    expect(draft.content).toBe(
      [
        'Câu hỏi: It was a very ------- decision.',
        'A. wise',
        'B. wisely',
        'Đáp án đúng: A',
        'Giải thích: Đứng trước danh từ cần tính từ.',
      ].join('\n'),
    );
  });

  it('không đưa id câu hỏi vào nội dung gửi AI', () => {
    const id = '0b6d3c8e-1f2a-4c5d-9e8f-123456789abc';
    const draft = draftOf({ id });
    expect(`${draft.title} ${draft.content}`).not.toContain(id);
  });

  it('chưa có giải thích thì bỏ qua', () => {
    expect(explanationChunk(question({ explanation: null }))).toBeNull();
    expect(explanationChunk(question({ explanation: '   ' }))).toBeNull();
  });
});

describe('planSync', () => {
  const draft = draftOf();
  const stored = {
    id: 'chunk-1',
    sourceKey: draft.sourceKey,
    contentHash: draft.contentHash,
    model: 'm1',
  };

  it('nội dung không đổi thì không làm gì', () => {
    expect(planSync([draft], [stored], 'm1')).toEqual({ obsoleteIds: [], missing: [] });
  });

  it('sửa lời giải thích thì xóa đoạn cũ và tạo lại', () => {
    const edited = draftOf({ explanation: 'Giải thích mới.' });
    expect(planSync([edited], [stored], 'm1')).toEqual({
      obsoleteIds: ['chunk-1'],
      missing: [edited],
    });
  });

  it('đổi model thì tạo lại vector', () => {
    expect(planSync([draft], [stored], 'm2')).toEqual({
      obsoleteIds: ['chunk-1'],
      missing: [draft],
    });
  });

  it('câu bị xóa thì xóa đoạn', () => {
    expect(planSync([], [stored], 'm1')).toEqual({ obsoleteIds: ['chunk-1'], missing: [] });
  });
});

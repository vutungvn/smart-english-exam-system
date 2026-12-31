import { describe, expect, it } from 'vitest';
import { KnowledgeSource, Skill } from '../../generated/prisma/enums.js';
import {
  explanationChunk,
  noteChunks,
  planSync,
  splitNote,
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

describe('splitNote', () => {
  const paragraph = (letter: string, length: number) => `${letter} `.repeat(length / 2).trim();

  it('bài ngắn giữ nguyên một đoạn, nội dung trống thì không có đoạn', () => {
    expect(splitNote('Ý một.\n\nÝ hai.')).toEqual(['Ý một.\n\nÝ hai.']);
    expect(splitNote('  \n ')).toEqual([]);
  });

  it('bài dài chia theo đoạn văn, không mất nội dung', () => {
    const blocks = ['a', 'b', 'c', 'd'].map((letter) => paragraph(letter, 400));
    const chunks = splitNote(blocks.join('\n\n'));
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join('\n\n')).toBe(blocks.join('\n\n'));
  });

  it('dòng dẫn kết thúc bằng dấu hai chấm không bị tách khỏi danh sách', () => {
    const list = `- ${paragraph('x', 700)}`;
    const chunks = splitNote(`${paragraph('a', 780)}\n\n**Bẫy thường gặp:**\n\n${list}`);
    expect(chunks[1]).toBe(`**Bẫy thường gặp:**\n\n${list}`);
  });

  it('phần cuối quá ngắn thì gộp vào đoạn trước', () => {
    const chunks = splitNote(`${paragraph('a', 700)}\n\n${paragraph('b', 790)}\n\nMột câu lẻ.`);
    expect(chunks).toHaveLength(2);
    expect(chunks[1]).toContain('Một câu lẻ.');
  });

  it('một khối rất dài, kể cả không có khoảng trắng, vẫn được cắt nhỏ', () => {
    expect(splitNote(paragraph('từ', 5000)).every((chunk) => chunk.length <= 1000)).toBe(true);
    const chunks = splitNote('x'.repeat(5000));
    expect(chunks.every((chunk) => chunk.length <= 1000)).toBe(true);
    expect(chunks.join('')).toHaveLength(5000);
  });
});

describe('noteChunks', () => {
  it('đoạn nào cũng kèm tiêu đề và có khóa riêng', () => {
    const content = ['a', 'b', 'c'].map((letter) => letter.repeat(700)).join('\n\n');
    const chunks = noteChunks({ id: 'n1', title: 'Mạo từ', content });
    expect(chunks.map((chunk) => chunk.sourceKey)).toEqual(['note:n1#1', 'note:n1#2', 'note:n1#3']);
    expect(chunks.every((chunk) => chunk.title === 'Mạo từ' && chunk.noteId === 'n1')).toBe(true);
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

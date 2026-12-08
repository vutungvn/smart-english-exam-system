import { describe, expect, it } from 'vitest';
import type { PaperQuestion, PaperSection, QuestionType } from '@/api/generated';
import { isAnswered, progressOf } from './attempt-progress';
import type { LocalAnswer } from './use-answer-sync';

const question = (id: string, type: QuestionType = 'SINGLE_CHOICE') =>
  ({ examQuestionId: id, type }) as PaperQuestion;

const answer = (patch: Partial<LocalAnswer> = {}): LocalAnswer => ({
  selectedOptionId: null,
  textAnswer: null,
  isFlagged: false,
  ...patch,
});

// Hai phần thi: 2 câu trắc nghiệm, 1 câu Writing, 1 câu Speaking
const sections = [
  { blocks: [{ group: null, questions: [question('q1'), question('q2')] }] },
  {
    blocks: [
      {
        group: null,
        questions: [question('q3', 'WRITTEN_RESPONSE'), question('q4', 'SPOKEN_RESPONSE')],
      },
    ],
  },
] as PaperSection[];

describe('isAnswered', () => {
  it('trắc nghiệm tính là đã làm khi đã chọn phương án', () => {
    expect(isAnswered(question('q1'), answer({ selectedOptionId: 'opt-a' }))).toBe(true);
    expect(isAnswered(question('q1'), undefined)).toBe(false);
  });

  it('Writing chỉ có khoảng trắng hoặc chỉ đánh dấu thì chưa tính', () => {
    const q = question('q3', 'WRITTEN_RESPONSE');
    expect(isAnswered(q, answer({ textAnswer: '   ' }))).toBe(false);
    expect(isAnswered(q, answer({ isFlagged: true }))).toBe(false);
    expect(isAnswered(q, answer({ textAnswer: 'Dear Sir' }))).toBe(true);
  });

  it('Speaking tính là đã làm khi đã có bài ghi âm', () => {
    const q = question('q4', 'SPOKEN_RESPONSE');
    expect(isAnswered(q, undefined, new Set(['q4']))).toBe(true);
    expect(isAnswered(q, undefined)).toBe(false);
  });
});

describe('progressOf', () => {
  const answers = {
    q1: answer({ selectedOptionId: 'opt-a' }),
    q2: answer({ isFlagged: true }),
    q3: answer({ textAnswer: 'My answer' }),
  };

  it('đếm tổng số câu, đã làm, bỏ trống, đánh dấu trên toàn đề', () => {
    expect(progressOf(sections, answers, new Set(['q4']))).toEqual({
      total: 4,
      answered: 3,
      blank: 1,
      flagged: 1,
    });
  });

  it('câu Speaking chưa ghi âm vẫn tính là bỏ trống', () => {
    expect(progressOf(sections, answers)).toMatchObject({ answered: 2, blank: 2 });
  });
});

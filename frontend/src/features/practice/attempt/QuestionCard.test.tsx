import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PaperQuestion, Skill } from '@/api/generated';
import { QuestionCard } from './QuestionCard';

const content = 'When is the new café opening?';
const question = {
  examQuestionId: 'eq1',
  number: 7,
  type: 'SINGLE_CHOICE',
  content,
  options: [],
} as unknown as PaperQuestion;

const renderCard = (skill: Skill, part: number) =>
  render(
    <QuestionCard
      question={question}
      skill={skill}
      part={part}
      answer={undefined}
      onChange={() => undefined}
      active={false}
    />,
  );

describe('QuestionCard', () => {
  it('Listening Part 2: không in câu hỏi, chỉ hiện câu hướng dẫn', () => {
    renderCard('LISTENING', 2);
    expect(screen.queryByText(content)).not.toBeInTheDocument();
    expect(
      screen.getByText('Listen to the question and choose the best response.'),
    ).toBeInTheDocument();
  });

  it('Reading Part 6: số câu trong câu dẫn hiện thành ô riêng', () => {
    render(
      <QuestionCard
        question={{ ...question, content: 'Chọn phương án phù hợp nhất cho chỗ trống [1].' }}
        skill="READING"
        part={6}
        blanks={new Map([[1, 131]])}
        answer={undefined}
        onChange={() => undefined}
        active={false}
      />,
    );
    const number = screen.getByText('131');
    expect(number.tagName).toBe('SPAN');
    expect(number.parentElement).toHaveTextContent('Choose the best option for blank 131.');
  });

  it.each([
    ['LISTENING', 3],
    ['READING', 5],
    ['SPEAKING', 2],
  ] as const)('%s Part %i: vẫn in câu hỏi', (skill, part) => {
    renderCard(skill, part);
    expect(screen.getByText(content)).toBeInTheDocument();
  });
});

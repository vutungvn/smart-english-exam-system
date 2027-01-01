import { describe, expect, it } from 'vitest';
import { AttemptMode, ExamKind, ScoringScale, Skill } from '../../generated/prisma/enums.js';
import { isSinglePlay, listeningAudioIds } from './audio-play-rules.js';

describe('isSinglePlay', () => {
  const { STANDARD, AI_PRACTICE } = ExamKind;
  const { TOEIC_990, TOEIC_SW, PERCENT } = ScoringScale;

  it.each([
    ['cả đề 990', AttemptMode.FULL, STANDARD, TOEIC_990, true],
    ['luyện theo Part của đề 990', AttemptMode.PART, STANDARD, TOEIC_990, false],
    ['cả đề chấm %', AttemptMode.FULL, STANDARD, PERCENT, false],
    ['cả đề Speaking & Writing', AttemptMode.FULL, STANDARD, TOEIC_SW, false],
    ['bộ luyện tập AI', AttemptMode.FULL, AI_PRACTICE, PERCENT, false],
  ])('%s', (_name, mode, kind, scoringScale, expected) => {
    expect(isSinglePlay(mode, { kind, scoringScale })).toBe(expected);
  });
});

describe('listeningAudioIds', () => {
  it('audio của câu theo id câu trong đề, audio nhóm theo id nhóm; bỏ Part không phải Listening', () => {
    const question = (id: string, audioKey: string | null, group: object | null = null) => ({
      id,
      question: { audioKey, group },
    });
    const group = { id: 'g1', audioKey: 'group.mp3' };
    const paper = {
      sections: [
        { skill: Skill.LISTENING, questions: [question('q1', 'q1.mp3'), question('q2', null)] },
        {
          skill: Skill.LISTENING,
          questions: [question('q3', null, group), question('q4', null, group)],
        },
        { skill: Skill.SPEAKING, questions: [question('q5', 'q5.mp3')] },
      ],
    } as unknown as Parameters<typeof listeningAudioIds>[0];

    expect([...listeningAudioIds(paper)]).toEqual(['q1', 'g1']);
  });
});

import { describe, expect, it } from 'vitest';
import { readSeedNotes } from '../../../prisma/seed/knowledge.seed.js';
import { KnowledgeIndexStatus, Skill } from '../../generated/prisma/enums.js';
import { EVAL_QUESTIONS } from './knowledge-eval-questions.js';
import { noteStatus, normalizeTitle, partError } from './knowledge-note-rules.js';

describe('Quy tắc ghi chú', () => {
  it('Part phải thuộc kỹ năng đã chọn', () => {
    expect(partError(Skill.READING, 5)).toBeNull();
    expect(partError(Skill.WRITING, null)).toBeNull();
    expect(partError(null, null)).toBeNull();
    expect(partError(Skill.READING, 1)).toContain('5, 6, 7');
    expect(partError(null, 5)).toContain('Chọn kỹ năng');
  });

  it('ghi chú tắt luôn hiện "Đã tắt" dù vector ở trạng thái nào', () => {
    const { PENDING, READY } = KnowledgeIndexStatus;
    expect(noteStatus({ isActive: false, indexStatus: READY })).toBe('DISABLED');
    expect(noteStatus({ isActive: true, indexStatus: PENDING })).toBe('PROCESSING');
  });

  it('tiêu đề gõ bằng hai kiểu Unicode được coi là một', () => {
    expect(normalizeTitle('  Mạo   từ '.normalize('NFD'))).toBe('Mạo từ');
  });
});

describe('Ghi chú soạn sẵn', () => {
  const notes = readSeedNotes();

  it('đủ 36 bài, mã và tiêu đề không trùng, phủ đủ 4 kỹ năng', () => {
    expect(notes).toHaveLength(36);
    expect(new Set(notes.map((note) => note.code)).size).toBe(36);
    expect(new Set(notes.map((note) => note.title.toLowerCase())).size).toBe(36);
    expect(new Set(notes.map((note) => note.skill))).toEqual(
      new Set([Skill.LISTENING, Skill.READING, Skill.SPEAKING, Skill.WRITING, null]),
    );
  });

  it('mọi mã trong bộ câu hỏi đánh giá đều có ghi chú', () => {
    const codes = new Set(notes.map((note) => note.code));
    const expected = EVAL_QUESTIONS.flatMap((item) => item.expected);
    expect(expected.filter((code) => !codes.has(code))).toEqual([]);
    expect(EVAL_QUESTIONS.filter((item) => item.expected.length > 0)).toHaveLength(25);
  });
});

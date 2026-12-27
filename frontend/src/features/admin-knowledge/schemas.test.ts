import { describe, expect, it } from 'vitest';
import { noteSchema, toNoteBody, toNoteValues, type NoteValues } from './schemas';

const values = (overrides: Partial<NoteValues> = {}): NoteValues => ({
  ...toNoteValues(null),
  title: 'Mạo từ',
  content: 'Nội dung',
  ...overrides,
});
const errorPath = (overrides: Partial<NoteValues>) =>
  noteSchema.safeParse(values(overrides)).error?.issues[0]?.path[0];

describe('noteSchema', () => {
  it('nhận ghi chú dùng chung và ghi chú gắn đúng Part', () => {
    expect(noteSchema.safeParse(values()).success).toBe(true);
    expect(noteSchema.safeParse(values({ skill: 'READING', part: '5' })).success).toBe(true);
  });

  it('báo lỗi đúng ô: tiêu đề ngắn, nội dung trống hoặc quá dài, Part sai kỹ năng', () => {
    expect(errorPath({ title: ' a ' })).toBe('title');
    expect(errorPath({ content: '  ' })).toBe('content');
    expect(errorPath({ content: 'a'.repeat(5001) })).toBe('content');
    expect(errorPath({ skill: 'READING', part: '1' })).toBe('part');
    expect(errorPath({ skill: '', part: '5' })).toBe('part');
  });

  it('không chọn kỹ năng, Part thì gửi null để xóa giá trị cũ', () => {
    expect(toNoteBody(values())).toMatchObject({ skill: null, part: null });
    expect(toNoteBody(values({ skill: 'WRITING', part: '3' }))).toMatchObject({
      skill: 'WRITING',
      part: 3,
    });
  });
});

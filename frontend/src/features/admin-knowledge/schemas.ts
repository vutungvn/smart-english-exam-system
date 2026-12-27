import * as z from 'zod';
import type { CreateKnowledgeNoteDto, KnowledgeNoteDetail } from '@/api/generated';
import { findPartRule } from '@/features/question-bank/toeic';

/** Khớp giới hạn ở backend (knowledge-note-rules.ts) */
export const MAX_TITLE = 200;
export const MAX_CONTENT = 5000;

/** skill, part là giá trị của <select>: chuỗi rỗng nghĩa là không chọn */
export const noteSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, `Tiêu đề dài từ 3 đến ${MAX_TITLE} ký tự`)
      .max(MAX_TITLE, `Tiêu đề dài từ 3 đến ${MAX_TITLE} ký tự`),
    category: z.enum(['GRAMMAR', 'VOCABULARY', 'STRATEGY']),
    skill: z.enum(['', 'LISTENING', 'READING', 'SPEAKING', 'WRITING']),
    part: z.string(),
    content: z
      .string()
      .trim()
      .min(1, 'Nhập nội dung ghi chú')
      .max(MAX_CONTENT, `Nội dung tối đa ${MAX_CONTENT.toLocaleString('vi-VN')} ký tự`),
    isActive: z.boolean(),
  })
  .superRefine(({ skill, part }, ctx) => {
    if (part && !(skill && findPartRule(skill, Number(part)))) {
      ctx.addIssue({ code: 'custom', path: ['part'], message: 'Part không thuộc kỹ năng đã chọn' });
    }
  });

export type NoteValues = z.infer<typeof noteSchema>;

export function toNoteValues(note: KnowledgeNoteDetail | null): NoteValues {
  return {
    title: note?.title ?? '',
    category: note?.category ?? 'GRAMMAR',
    skill: note?.skill ?? '',
    part: note?.part ? String(note.part) : '',
    content: note?.content ?? '',
    isActive: note?.isActive ?? true,
  };
}

export function toNoteBody(values: NoteValues): CreateKnowledgeNoteDto {
  return {
    ...values,
    skill: values.skill || null,
    part: values.part ? Number(values.part) : null,
  };
}

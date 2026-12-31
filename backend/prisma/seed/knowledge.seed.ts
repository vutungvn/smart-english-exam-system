import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { KnowledgeNoteCategory, Skill } from '../../src/generated/prisma/enums.js';
import {
  MAX_NOTE_CONTENT,
  MAX_NOTE_TITLE,
  normalizeContent,
  normalizeTitle,
  partError,
} from '../../src/modules/knowledge/knowledge-note-rules.js';

const NOTES_DIR = resolve(import.meta.dirname, 'knowledge-notes');
const SHARED = 'chung';
const CATEGORIES: Record<string, KnowledgeNoteCategory> = {
  'Ngữ pháp': KnowledgeNoteCategory.GRAMMAR,
  'Từ vựng': KnowledgeNoteCategory.VOCABULARY,
  'Chiến lược': KnowledgeNoteCategory.STRATEGY,
};

export interface SeedNote {
  /** Mã cố định của bài soạn sẵn (G01, R04…): đổi mã thì bị nạp thành bài mới */
  code: string;
  title: string;
  category: KnowledgeNoteCategory;
  skill: Skill | null;
  part: number | null;
  content: string;
}

/**
 * Đọc tệp ghi chú: mỗi bài bắt đầu bằng "## <mã> · <tiêu đề>", dòng kế tiếp
 * "Nhóm: … | Kỹ năng: … | Part: …" ("chung" là không gắn kỹ năng, Part), còn lại là nội dung
 */
export function parseNotes(markdown: string): SeedNote[] {
  return markdown
    .replace(/\r\n/g, '\n')
    .split(/^## /m)
    .slice(1)
    .map((block) => {
      const match = /^(\w+) · (.+)\n+Nhóm: (.+?) \| Kỹ năng: (.+?) \| Part: (.+)\n([\s\S]+)$/.exec(
        block,
      );
      const heading = block.split('\n', 1)[0];
      if (!match) throw new Error(`Ghi chú sai định dạng: ${heading}`);
      const [, code, title, categoryName, skillName, partName, content] = match;
      const note: SeedNote = {
        code,
        title: normalizeTitle(title),
        category: CATEGORIES[categoryName],
        skill: skillName === SHARED ? null : Skill[skillName.toUpperCase() as Skill],
        part: partName === SHARED ? null : Number(partName),
        content: normalizeContent(content),
      };
      if (
        !note.category ||
        note.skill === undefined ||
        note.title.length > MAX_NOTE_TITLE ||
        note.content.length > MAX_NOTE_CONTENT ||
        partError(note.skill, note.part)
      ) {
        throw new Error(`Ghi chú có thông tin không hợp lệ: ${heading}`);
      }
      return note;
    });
}

export function readSeedNotes(): SeedNote[] {
  return readdirSync(NOTES_DIR)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .flatMap((file) => parseNotes(readFileSync(resolve(NOTES_DIR, file), 'utf8')));
}

/**
 * Nạp ghi chú soạn sẵn cho chatbot, chạy mỗi lần deploy. Mỗi mã chỉ nạp một lần (knowledge_note_seeds)
 * nên không ghi đè bài admin đã sửa, không tạo lại bài đã xóa. Vector do backend tạo sau khi khởi động
 */
export async function seedKnowledgeNotes(prisma: PrismaClient): Promise<void> {
  const notes = readSeedNotes();
  const seeded = await prisma.knowledgeNoteSeed.findMany({ select: { code: true } });
  const done = new Set(seeded.map((seed) => seed.code));
  let created = 0;

  for (const { code, ...data } of notes) {
    if (done.has(code)) continue;
    // Admin đã tự viết bài cùng tiêu đề: giữ bài của admin
    const existing = await prisma.knowledgeNote.findFirst({
      where: { title: { equals: data.title, mode: 'insensitive' } },
      select: { id: true },
    });
    await prisma.knowledgeNoteSeed.create({
      data: { code, ...(existing ? {} : { note: { create: data } }) },
    });
    if (!existing) created++;
  }
  console.log(`• Ghi chú kiến thức: ${notes.length} bài soạn sẵn (mới ${created})`);
}

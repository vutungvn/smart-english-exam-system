import { createHash } from 'node:crypto';
import { KnowledgeSource, type Skill } from '../../generated/prisma/enums.js';
import { describePart, findPartRule } from '../questions/toeic-parts.js';

/** Đổi cách ghép nội dung đoạn thì tăng số này: cả kho được tạo lại vector */
const CHUNK_VERSION = 1;
const MAX_TITLE_LENGTH = 255;
/** Đoạn của ghi chú: đủ dài để trọn một ý, đủ ngắn để vector không gộp nhiều ý khác nhau */
const MAX_NOTE_CHUNK = 800;
/** Phần cuối ngắn hơn mức này thì gộp vào đoạn trước, tránh đoạn chỉ có một câu lẻ */
const MIN_NOTE_CHUNK = 200;

/** Một đoạn cần có trong kho kiến thức, chưa có vector */
export interface KnowledgeChunkDraft {
  source: KnowledgeSource;
  sourceKey: string;
  questionId: string | null;
  noteId: string | null;
  title: string;
  content: string;
  contentHash: string;
}

export interface ExplainedQuestion {
  id: string;
  skill: Skill;
  part: number;
  content: string;
  explanation: string | null;
  topic: { name: string };
  options: { label: string; content: string; isCorrect: boolean }[];
}

function hashOf(title: string, content: string): string {
  return createHash('sha256')
    .update(JSON.stringify([CHUNK_VERSION, title, content]))
    .digest('hex');
}

/**
 * Lời giải thích của giáo viên thành một đoạn, kèm câu hỏi và phương án để tìm được theo nội dung câu.
 * Không kèm đoạn văn, lời thoại của nhóm: dài, làm loãng nghĩa của vector. Trả null khi chưa có giải thích
 */
export function explanationChunk(question: ExplainedQuestion): KnowledgeChunkDraft | null {
  const explanation = question.explanation?.trim();
  if (!explanation) return null;

  const rule = findPartRule(question.skill, question.part);
  const part = rule ? describePart(rule) : `${question.skill} Part ${question.part}`;
  const title = `${part} – ${question.topic.name}`.slice(0, MAX_TITLE_LENGTH);
  const correct = question.options.find((option) => option.isCorrect);
  const content = [
    `Câu hỏi: ${question.content}`,
    ...question.options.map((option) => `${option.label}. ${option.content}`),
    ...(correct ? [`Đáp án đúng: ${correct.label}`] : []),
    `Giải thích: ${explanation}`,
  ].join('\n');

  return {
    source: KnowledgeSource.EXPLANATION,
    sourceKey: `question:${question.id}`,
    questionId: question.id,
    noteId: null,
    title,
    content,
    contentHash: hashOf(title, content),
  };
}

/** Cắt một khối quá dài: theo dòng, dòng vẫn quá dài thì theo từ */
function splitLongBlock(block: string): string[] {
  const separator = block.includes('\n') ? '\n' : ' ';
  const pieces: string[] = [];
  let current = '';
  for (const part of block.split(separator)) {
    const units =
      part.length <= MAX_NOTE_CHUNK
        ? [part]
        : separator === '\n' && part.includes(' ')
          ? splitLongBlock(part)
          : (part.match(new RegExp(`.{1,${MAX_NOTE_CHUNK}}`, 'gsu')) ?? []);
    for (const unit of units) {
      const joined = current ? `${current}${separator}${unit}` : unit;
      if (joined.length > MAX_NOTE_CHUNK) {
        pieces.push(current);
        current = unit;
      } else {
        current = joined;
      }
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

/** Chia nội dung ghi chú theo đoạn văn (cách nhau bằng dòng trống), ghép các đoạn ngắn liền nhau */
export function splitNote(content: string): string[] {
  const text = content.trim();
  if (text.length <= MAX_NOTE_CHUNK) return text ? [text] : [];

  const blocks = text
    // Dòng dẫn kết thúc bằng ":" luôn đi cùng danh sách ngay sau nó
    .split(/(?<!:\**)\n\s*\n/)
    .flatMap((block) => (block.length > MAX_NOTE_CHUNK ? splitLongBlock(block) : [block]));
  const chunks: string[] = [];
  for (const block of blocks) {
    const last = chunks.at(-1);
    if (last !== undefined && last.length + block.length + 2 <= MAX_NOTE_CHUNK) {
      chunks[chunks.length - 1] = `${last}\n\n${block}`;
    } else {
      chunks.push(block);
    }
  }
  const tail = chunks.at(-1) ?? '';
  if (chunks.length > 1 && tail.length < MIN_NOTE_CHUNK) {
    chunks.pop();
    chunks[chunks.length - 1] += `\n\n${tail}`;
  }
  return chunks;
}

/** Các đoạn của một ghi chú; tiêu đề đi kèm mọi đoạn để đoạn nào cũng biết đang nói về gì */
export function noteChunks(note: {
  id: string;
  title: string;
  content: string;
}): KnowledgeChunkDraft[] {
  return splitNote(note.content).map((content, index) => ({
    source: KnowledgeSource.NOTE,
    sourceKey: `note:${note.id}#${index + 1}`,
    questionId: null,
    noteId: note.id,
    title: note.title,
    content,
    contentHash: hashOf(note.title, content),
  }));
}

export interface StoredChunk {
  id: string;
  sourceKey: string;
  contentHash: string;
  model: string;
}

/**
 * So kho hiện có với các đoạn cần có. Đoạn cũ (nguồn bị xóa, nội dung đổi, vector của model khác) phải
 * xóa ngay, kể cả khi chưa tạo được vector mới: thiếu tài liệu vẫn tốt hơn trả lời theo nội dung cũ
 */
export function planSync(
  drafts: readonly KnowledgeChunkDraft[],
  stored: readonly StoredChunk[],
  model: string,
): { obsoleteIds: string[]; missing: KnowledgeChunkDraft[] } {
  const hashByKey = new Map(drafts.map((draft) => [draft.sourceKey, draft.contentHash]));
  const obsoleteIds: string[] = [];
  const upToDate = new Set<string>();
  for (const chunk of stored) {
    if (chunk.model === model && hashByKey.get(chunk.sourceKey) === chunk.contentHash) {
      upToDate.add(chunk.sourceKey);
    } else {
      obsoleteIds.push(chunk.id);
    }
  }
  return { obsoleteIds, missing: drafts.filter((draft) => !upToDate.has(draft.sourceKey)) };
}

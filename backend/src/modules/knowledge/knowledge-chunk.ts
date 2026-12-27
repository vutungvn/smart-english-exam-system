import { createHash } from 'node:crypto';
import { KnowledgeSource, type Skill } from '../../generated/prisma/enums.js';
import { describePart, findPartRule } from '../questions/toeic-parts.js';

/** Đổi cách ghép nội dung đoạn thì tăng số này: cả kho được tạo lại vector */
const CHUNK_VERSION = 1;
const MAX_TITLE_LENGTH = 255;

/** Một đoạn cần có trong kho kiến thức, chưa có vector */
export interface KnowledgeChunkDraft {
  source: KnowledgeSource;
  sourceKey: string;
  questionId: string | null;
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
    title,
    content,
    contentHash: hashOf(title, content),
  };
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

import { ApiProperty } from '@nestjs/swagger';
import { KnowledgeNoteCategory, Skill } from '../../generated/prisma/enums.js';
import { KNOWLEDGE_NOTE_STATUSES, type KnowledgeNoteStatus } from './knowledge-note-rules.js';

export class KnowledgeNoteItem {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Phân biệt despite và although' })
  title: string;

  @ApiProperty({ enum: KnowledgeNoteCategory, enumName: 'KnowledgeNoteCategory' })
  category: KnowledgeNoteCategory;

  @ApiProperty({ enum: Skill, enumName: 'Skill', nullable: true, description: 'null: dùng chung' })
  skill: Skill | null;

  @ApiProperty({ type: Number, nullable: true, example: 5 })
  part: number | null;

  @ApiProperty({ description: 'false: chatbot không dùng' })
  isActive: boolean;

  @ApiProperty({
    enum: KNOWLEDGE_NOTE_STATUSES,
    enumName: 'KnowledgeNoteStatus',
    description: 'PROCESSING: chờ tạo vector · READY: chatbot tìm thấy được · FAILED: tự thử lại',
  })
  status: KnowledgeNoteStatus;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Gửi lại trong PATCH để kiểm tra xung đột',
  })
  updatedAt: Date;
}

export class KnowledgeNoteDetail extends KnowledgeNoteItem {
  @ApiProperty()
  content: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

export class KnowledgeStats {
  @ApiProperty({ example: 36, description: 'Tổng số ghi chú' })
  notes: number;

  @ApiProperty({ example: 34 })
  ready: number;

  @ApiProperty({ example: 1 })
  processing: number;

  @ApiProperty({ example: 0 })
  failed: number;

  @ApiProperty({ example: 1 })
  disabled: number;

  @ApiProperty({ example: 422, description: 'Lời giải thích câu hỏi đã có trong kho' })
  explanations: number;
}

export class KnowledgeSearchHit {
  @ApiProperty({ format: 'uuid' })
  noteId: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ description: 'Đoạn khớp với câu hỏi' })
  content: string;

  @ApiProperty({ example: 0.72, description: 'Mức liên quan, càng gần 1 càng liên quan' })
  similarity: number;

  @ApiProperty({ description: 'Vượt ngưỡng: chatbot sẽ dùng đoạn này' })
  relevant: boolean;
}

export class KnowledgeSearchResult {
  @ApiProperty({ example: 0.64, description: 'Ngưỡng liên quan đang dùng' })
  minSimilarity: number;

  @ApiProperty({ type: [KnowledgeSearchHit], description: 'Liên quan nhất trước, tối đa 4 đoạn' })
  hits: KnowledgeSearchHit[];
}

import { ApiProperty } from '@nestjs/swagger';
import {
  ChatMessageStatus,
  ChatRole,
  KnowledgeSource,
  Skill,
} from '../../generated/prisma/enums.js';
import { AiQuota } from '../ai-explanations/ai-explanations.types.js';

/** Tối đa mỗi tin của học viên */
export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_TITLE_LENGTH = 100;

export class ChatStatus {
  @ApiProperty({ description: 'true: đang thi tính giờ, khóa toàn bộ trợ giảng tới khi nộp bài' })
  lockedByExam: boolean;

  @ApiProperty({ description: 'true: chưa có GEMINI_API_KEY, câu trả lời là dữ liệu mẫu' })
  simulated: boolean;

  @ApiProperty({ type: AiQuota })
  quota: AiQuota;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Hội thoại đang có câu trả lời dở; mỗi lúc chỉ trả lời một câu',
  })
  activeConversationId: string | null;
}

export class ChatQuestionRef {
  @ApiProperty({ format: 'uuid' })
  attemptId: string;

  @ApiProperty({ format: 'uuid' })
  examQuestionId: string;

  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ example: 5 })
  part: number;
}

export class ChatConversationItem {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Reading Part 5 – Câu 112',
    description: 'null: hội thoại chung chưa có tin nào',
  })
  title: string | null;

  @ApiProperty({ type: ChatQuestionRef, nullable: true, description: 'null: hỏi chung' })
  question: ChatQuestionRef | null;

  @ApiProperty({
    description: 'true: câu này nằm trong bài đang luyện, nộp bài xong mới xem và hỏi tiếp được',
  })
  locked: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastMessageAt: Date | null;
}

export class ChatConversationDetail extends ChatConversationItem {
  @ApiProperty({
    type: Number,
    nullable: true,
    example: 112,
    description: 'Số câu ở trang xem lại; null: hỏi chung',
  })
  questionNumber: number | null;

  @ApiProperty({ description: 'true: câu trắc nghiệm học viên đã chọn sai (để gợi ý câu hỏi)' })
  answeredWrong: boolean;
}

export class ChatSource {
  @ApiProperty({ enum: KnowledgeSource, enumName: 'KnowledgeSource' })
  source: KnowledgeSource;

  @ApiProperty({ format: 'uuid', description: 'Id ghi chú hoặc id câu hỏi' })
  id: string;

  @ApiProperty({
    example: 'Phân biệt despite và although',
    description: 'Lời giải thích còn xem được: "Câu 112 · tên đề"',
  })
  title: string;

  @ApiProperty({ description: 'false: tài liệu đã bị tắt, bị xóa hoặc hiện không được xem' })
  available: boolean;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Lời giải thích: bài làm để mở câu này ở trang xem lại',
  })
  attemptId: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  examQuestionId: string | null;
}

export class ChatMessageItem {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'Thứ tự trong hội thoại, dùng làm con trỏ phân trang (before)' })
  seq: number;

  @ApiProperty({ enum: ChatRole, enumName: 'ChatRole' })
  role: ChatRole;

  @ApiProperty({
    enum: ChatMessageStatus,
    enumName: 'ChatMessageStatus',
    description:
      'STREAMING: đang trả lời · DONE · STOPPED: học viên bấm dừng · INCOMPLETE: lỗi giữa chừng, ' +
      'giữ phần đã có · FAILED: lỗi khi chưa có chữ, bấm thử lại được',
  })
  status: ChatMessageStatus;

  @ApiProperty()
  content: string;

  @ApiProperty({ type: [ChatSource], description: 'Tài liệu đã đưa cho AI ở câu trả lời này' })
  sources: ChatSource[];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

export class ChatMessagePage {
  @ApiProperty({ type: [ChatMessageItem], description: 'Cũ trước, mới sau' })
  items: ChatMessageItem[];

  @ApiProperty({ description: 'Còn tin cũ hơn: gọi tiếp với before = seq của tin đầu danh sách' })
  hasMore: boolean;
}

export class ChatExchange {
  @ApiProperty({ type: ChatMessageItem, description: 'Tin của học viên' })
  message: ChatMessageItem;

  @ApiProperty({
    type: ChatMessageItem,
    description: 'Câu trả lời, thường ở trạng thái STREAMING; chữ tới qua Socket.IO /chat',
  })
  reply: ChatMessageItem;

  @ApiProperty({ type: AiQuota })
  quota: AiQuota;
}

export class ChatNoteSource {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ description: 'Markdown' })
  content: string;
}

/** Dữ liệu lưu ở cột chat_messages.sources */
export type StoredSource = Pick<ChatSource, 'source' | 'id' | 'title'>;

/** Sự kiện máy chủ phát qua Socket.IO namespace /chat, tới mọi tab của học viên */
export interface ChatEvents {
  /** Có câu trả lời mới bắt đầu (gửi tin hoặc thử lại): tab khác thêm hai tin này vào hội thoại */
  'chat:start': { conversationId: string; message: ChatMessageItem; reply: ChatMessageItem };
  /** offset: vị trí của đoạn trong câu trả lời, để tab vào giữa chừng ghép đúng chỗ */
  'chat:delta': { conversationId: string; messageId: string; offset: number; text: string };
  /** reply = null khi bị khóa vì đang làm bài: nội dung xem lại được sau khi nộp */
  'chat:end': {
    conversationId: string;
    messageId: string;
    status: ChatMessageStatus;
    reply: ChatMessageItem | null;
    quota: AiQuota;
  };
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { Trim } from '../../../common/transforms/trim.transform.js';
import { MAX_MESSAGE_LENGTH, MAX_TITLE_LENGTH } from '../ai-chat.types.js';

export class OpenChatConversationDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Bài đã nộp; bỏ trống cả hai trường để hỏi chung',
  })
  @ValidateIf((dto: OpenChatConversationDto) => dto.examQuestionId !== undefined)
  @IsUUID(undefined, { message: 'Cần mã bài làm khi hỏi về một câu' })
  attemptId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Câu trong đề của bài làm đó' })
  @ValidateIf((dto: OpenChatConversationDto) => dto.attemptId !== undefined)
  @IsUUID(undefined, { message: 'Cần mã câu hỏi khi hỏi về một bài làm' })
  examQuestionId?: string;
}

export class RenameChatConversationDto {
  @ApiProperty({ maxLength: MAX_TITLE_LENGTH })
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Tên hội thoại không được để trống' })
  @MaxLength(MAX_TITLE_LENGTH, { message: `Tên hội thoại tối đa ${MAX_TITLE_LENGTH} ký tự` })
  title: string;
}

export class SendChatMessageDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Trình duyệt sinh cho mỗi lần gửi; gửi lại cùng mã thì trả tin cũ, không tạo thêm',
  })
  @IsUUID(undefined, { message: 'clientId phải là UUID' })
  clientId: string;

  @ApiProperty({ maxLength: MAX_MESSAGE_LENGTH, example: 'Khi nào dùng despite và although?' })
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Hãy nhập câu hỏi' })
  @MaxLength(MAX_MESSAGE_LENGTH, { message: `Tin nhắn tối đa ${MAX_MESSAGE_LENGTH} ký tự` })
  content: string;
}

export class ChatMessagesQueryDto {
  @ApiPropertyOptional({ description: 'Lấy các tin cũ hơn tin có seq này' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'before phải là số nguyên' })
  @Min(1)
  @Max(2_147_483_647)
  before?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1)
  @Max(100)
  limit: number = 30;
}

import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { Trim } from '../../../common/transforms/trim.transform.js';
import { KnowledgeNoteCategory, Skill } from '../../../generated/prisma/enums.js';
import {
  KNOWLEDGE_NOTE_STATUSES,
  MAX_NOTE_CONTENT,
  MAX_NOTE_TITLE,
  normalizeContent,
  normalizeTitle,
  type KnowledgeNoteStatus,
} from '../knowledge-note-rules.js';

const normalize = (fn: (value: string) => string) =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? fn(value) : value));

export class CreateKnowledgeNoteDto {
  @ApiProperty({
    example: 'Phân biệt despite và although',
    minLength: 3,
    maxLength: MAX_NOTE_TITLE,
  })
  @normalize(normalizeTitle)
  @IsString({ message: 'Tiêu đề phải là chuỗi ký tự' })
  @Length(3, MAX_NOTE_TITLE, { message: `Tiêu đề dài từ 3 đến ${MAX_NOTE_TITLE} ký tự` })
  title: string;

  @ApiProperty({ enum: KnowledgeNoteCategory, enumName: 'KnowledgeNoteCategory' })
  @IsEnum(KnowledgeNoteCategory, { message: 'Nhóm không hợp lệ' })
  category: KnowledgeNoteCategory;

  @ApiPropertyOptional({
    enum: Skill,
    enumName: 'Skill',
    nullable: true,
    description: 'null: dùng chung',
  })
  @IsOptional()
  @IsEnum(Skill, { message: 'Kỹ năng không hợp lệ' })
  skill?: Skill | null;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Phải thuộc kỹ năng đã chọn' })
  @IsOptional()
  @IsInt({ message: 'Part phải là số nguyên' })
  @Min(1, { message: 'Part từ 1 đến 7' })
  @Max(7, { message: 'Part từ 1 đến 7' })
  part?: number | null;

  @ApiProperty({ minLength: 1, maxLength: MAX_NOTE_CONTENT })
  @normalize(normalizeContent)
  @IsString({ message: 'Nội dung phải là chuỗi ký tự' })
  @Length(1, MAX_NOTE_CONTENT, {
    message: `Nội dung không được trống, tối đa ${MAX_NOTE_CONTENT} ký tự`,
  })
  content: string;

  @ApiPropertyOptional({ default: true, description: 'false: lưu nhưng chatbot chưa dùng' })
  // Không dùng IsOptional: null sẽ lọt xuống cột NOT NULL
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean({ message: 'isActive phải là true hoặc false' })
  isActive?: boolean;
}

export class UpdateKnowledgeNoteDto extends PartialType(CreateKnowledgeNoteDto, {
  skipNullProperties: false,
}) {
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409',
  })
  @IsDateString({}, { message: 'updatedAt phải là thời điểm ISO 8601' })
  updatedAt: string;
}

export class KnowledgeNoteQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo tiêu đề (không phân biệt hoa thường)' })
  @IsOptional()
  @Trim()
  @IsString({ message: 'q phải là chuỗi' })
  @MaxLength(100, { message: 'Từ khóa tối đa 100 ký tự' })
  q?: string;

  @ApiPropertyOptional({ enum: KnowledgeNoteCategory, enumName: 'KnowledgeNoteCategory' })
  @IsOptional()
  @IsEnum(KnowledgeNoteCategory, { message: 'category không hợp lệ' })
  category?: KnowledgeNoteCategory;

  @ApiPropertyOptional({ enum: Skill, enumName: 'Skill' })
  @IsOptional()
  @IsEnum(Skill, { message: 'skill không hợp lệ' })
  skill?: Skill;

  @ApiPropertyOptional({ enum: KNOWLEDGE_NOTE_STATUSES, enumName: 'KnowledgeNoteStatus' })
  @IsOptional()
  @IsIn(KNOWLEDGE_NOTE_STATUSES, {
    message: `status thuộc: ${KNOWLEDGE_NOTE_STATUSES.join(', ')}`,
  })
  status?: KnowledgeNoteStatus;
}

export class SearchKnowledgeDto {
  @ApiProperty({ example: 'Khi nào dùng despite và although?', minLength: 2, maxLength: 1000 })
  @Trim()
  @IsString({ message: 'Câu hỏi phải là chuỗi ký tự' })
  @Length(2, 1000, { message: 'Câu hỏi dài từ 2 đến 1.000 ký tự' })
  question: string;
}

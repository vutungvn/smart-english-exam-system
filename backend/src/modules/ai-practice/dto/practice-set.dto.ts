import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsUUID,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import {
  MAX_PRACTICE_TOPICS,
  PRACTICE_QUESTION_COUNTS,
  type PracticeQuestionCount,
} from '../practice-rules.js';

export class CreatePracticeSetDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: MAX_PRACTICE_TOPICS,
    description:
      'Chủ đề Listening/Reading, theo thứ tự ưu tiên (số câu chia đều, dư cho chủ đề đầu)',
  })
  @IsArray({ message: 'Chọn chủ đề muốn luyện' })
  @ArrayMinSize(1, { message: 'Chọn ít nhất 1 chủ đề' })
  @ArrayMaxSize(MAX_PRACTICE_TOPICS, {
    message: `Chọn tối đa ${MAX_PRACTICE_TOPICS} chủ đề`,
  })
  @ArrayUnique({ message: 'Chủ đề bị chọn trùng' })
  @IsUUID('all', { each: true, message: 'Chủ đề không hợp lệ' })
  topicIds: string[];

  @ApiProperty({ enum: PRACTICE_QUESTION_COUNTS, example: 10 })
  @Type(() => Number)
  @IsInt({ message: 'Số câu phải là số nguyên' })
  @IsIn(PRACTICE_QUESTION_COUNTS, { message: 'Số câu chỉ nhận 10, 20 hoặc 30' })
  questionCount: PracticeQuestionCount;
}

export class PracticeSetQueryDto extends PaginationQueryDto {}

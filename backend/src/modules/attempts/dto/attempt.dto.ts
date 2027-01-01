import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { Trim } from '../../../common/transforms/trim.transform.js';
import { AttemptMode, ScoringScale, Skill } from '../../../generated/prisma/enums.js';
import { AUDIO_POSITION_MAX_SECONDS } from '../audio-play-rules.js';

export class ExamCatalogQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ScoringScale, enumName: 'ScoringScale' })
  @IsOptional()
  @IsEnum(ScoringScale, { message: 'scoringScale không hợp lệ' })
  scoringScale?: ScoringScale;

  @ApiPropertyOptional({
    enum: Skill,
    enumName: 'Skill',
    description: 'Đề có Part của kỹ năng này',
  })
  @IsOptional()
  @IsEnum(Skill, { message: 'skill không hợp lệ' })
  skill?: Skill;

  @ApiPropertyOptional({ description: 'Tìm theo tên đề (không phân biệt hoa thường)' })
  @IsOptional()
  @Trim()
  @IsString({ message: 'q phải là chuỗi' })
  @MaxLength(200, { message: 'Từ khóa tối đa 200 ký tự' })
  q?: string;
}

export class StartAttemptDto {
  @ApiProperty({
    enum: AttemptMode,
    enumName: 'AttemptMode',
    description: 'FULL: làm cả đề, đếm giờ · PART: luyện riêng một Part, không đếm giờ',
  })
  @IsEnum(AttemptMode, { message: 'mode chỉ nhận FULL hoặc PART' })
  mode: AttemptMode;

  @ApiPropertyOptional({ format: 'uuid', description: 'Bắt buộc khi mode = PART' })
  @IsOptional()
  @IsUUID('all', { message: 'sectionId không hợp lệ' })
  sectionId?: string;
}

const TEXT_MAX = 10000;

/** Không gửi trường = giữ nguyên; gửi null = xóa (bỏ chọn phương án, xóa bài viết) */
export class SaveAnswerDto {
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('all', { message: 'selectedOptionId không hợp lệ' })
  selectedOptionId?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: TEXT_MAX,
    description: 'Câu Writing',
  })
  @IsOptional()
  @IsString({ message: 'textAnswer phải là chuỗi' })
  @MaxLength(TEXT_MAX, { message: `Bài viết tối đa ${TEXT_MAX} ký tự` })
  textAnswer?: string | null;

  @ApiPropertyOptional({ description: 'Đánh dấu để xem lại' })
  @IsOptional()
  @IsBoolean({ message: 'isFlagged phải là true hoặc false' })
  isFlagged?: boolean;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Lúc học viên trả lời (mặc định: lúc server nhận); bản mới hơn được giữ',
  })
  @IsOptional()
  @IsDateString({}, { message: 'answeredAt phải là thời điểm ISO 8601' })
  answeredAt?: string;
}

// OmitType: lấy lại các trường (kèm validate) trừ answeredAt, vì ở đây answeredAt bắt buộc
export class SyncAnswerItemDto extends OmitType(SaveAnswerDto, ['answeredAt'] as const) {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('all', { message: 'examQuestionId không hợp lệ' })
  examQuestionId: string;

  @ApiProperty({ type: String, format: 'date-time', description: 'Bắt buộc khi đồng bộ lô' })
  @IsDateString({}, { message: 'answeredAt phải là thời điểm ISO 8601' })
  answeredAt: string;
}

/** Hàng đợi câu trả lời lưu ở máy khi mất mạng, gửi lại một lần khi có mạng */
export class SyncAnswersDto {
  @ApiProperty({ type: [SyncAnswerItemDto], minItems: 1, maxItems: 250 })
  @IsArray({ message: 'answers phải là mảng' })
  @ArrayMinSize(1, { message: 'Cần ít nhất 1 câu trả lời' })
  @ArrayMaxSize(250, { message: 'Mỗi lần đồng bộ tối đa 250 câu trả lời' })
  @ValidateNested({ each: true })
  @Type(() => SyncAnswerItemDto)
  answers: SyncAnswerItemDto[];
}

/** Vị trí đã nghe của một audio Listening ở đề full test */
export class SaveAudioPlayDto {
  @ApiProperty({
    type: 'number',
    minimum: 0,
    maximum: AUDIO_POSITION_MAX_SECONDS,
    description: 'Đã nghe tới giây thứ mấy; nhỏ hơn vị trí đã lưu thì giữ vị trí đã lưu',
  })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'positionSeconds phải là số, tối đa 2 chữ số lẻ' })
  @Min(0, { message: 'positionSeconds không được âm' })
  @Max(AUDIO_POSITION_MAX_SECONDS, {
    message: `positionSeconds tối đa ${AUDIO_POSITION_MAX_SECONDS}`,
  })
  positionSeconds: number;

  @ApiProperty({ description: 'true: đã nghe hết (không đổi lại thành false được)' })
  @IsBoolean({ message: 'finished phải là true hoặc false' })
  finished: boolean;
}

export const ATTEMPT_HISTORY_SORTS = ['submittedAt:desc', 'submittedAt:asc'] as const;
export type AttemptHistorySort = (typeof ATTEMPT_HISTORY_SORTS)[number];

/** GET /me/attempts: bài đã nộp của chính học viên */
export class AttemptHistoryQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Chỉ bài của đề này' })
  @IsOptional()
  @IsUUID('all', { message: 'examId không hợp lệ' })
  examId?: string;

  @ApiPropertyOptional({ enum: AttemptMode, enumName: 'AttemptMode' })
  @IsOptional()
  @IsEnum(AttemptMode, { message: 'mode phải là FULL hoặc PART' })
  mode?: AttemptMode;

  @ApiPropertyOptional({ enum: ATTEMPT_HISTORY_SORTS, default: 'submittedAt:desc' })
  @IsOptional()
  @IsIn(ATTEMPT_HISTORY_SORTS, { message: `sort thuộc: ${ATTEMPT_HISTORY_SORTS.join(', ')}` })
  sort: AttemptHistorySort = 'submittedAt:desc';
}

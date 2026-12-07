import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { Trim } from '../../../common/transforms/trim.transform.js';

/** PENDING: hàng chờ duyệt (cũ nhất trước) · REVIEWED: đã duyệt hoặc đã từ chối (mới xét nhất trước) */
export const APPLICATION_QUEUES = ['PENDING', 'REVIEWED'] as const;
export type ApplicationQueue = (typeof APPLICATION_QUEUES)[number];

// GET /admin/teacher-applications
export class AdminApplicationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: APPLICATION_QUEUES,
    enumName: 'TeacherApplicationQueue',
    default: 'PENDING',
  })
  @IsOptional()
  @IsIn(APPLICATION_QUEUES, { message: `queue thuộc: ${APPLICATION_QUEUES.join(', ')}` })
  queue: ApplicationQueue = 'PENDING';

  @ApiPropertyOptional({
    description: 'Tìm theo họ tên hoặc email giáo viên (không phân biệt hoa thường)',
  })
  @IsOptional()
  @Trim()
  @IsString({ message: 'q phải là chuỗi' })
  @MaxLength(100, { message: 'Từ khóa tối đa 100 ký tự' })
  q?: string;
}

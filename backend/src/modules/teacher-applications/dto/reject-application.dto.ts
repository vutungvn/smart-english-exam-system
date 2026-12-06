import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import { Trim } from '../../../common/transforms/trim.transform.js';

export const REJECT_REASON_LIMITS = { min: 10, max: 500 } as const;

// POST /admin/teacher-applications/{id}/reject: lý do gửi cho giáo viên (email, trang trạng thái)
export class RejectApplicationDto {
  @ApiProperty({
    minLength: REJECT_REASON_LIMITS.min,
    maxLength: REJECT_REASON_LIMITS.max,
    example: 'Minh chứng chưa rõ ràng, vui lòng gửi bản scan chứng chỉ TOEIC còn hạn.',
  })
  @Trim()
  @IsString({ message: 'Lý do từ chối phải là chuỗi ký tự' })
  @Length(REJECT_REASON_LIMITS.min, REJECT_REASON_LIMITS.max, {
    message: `Lý do từ chối dài từ ${REJECT_REASON_LIMITS.min} đến ${REJECT_REASON_LIMITS.max} ký tự`,
  })
  reason: string;
}

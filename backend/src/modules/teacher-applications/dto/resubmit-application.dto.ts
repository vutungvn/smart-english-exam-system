import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsString, IsUUID, Length } from 'class-validator';
import { Trim } from '../../../common/transforms/trim.transform.js';
import { CREDENTIAL_LIMITS } from '../teacher-credentials.js';

/**
 * Các trường chữ của form gửi lại hồ sơ (multipart/form-data). Tệp mới đi riêng ở trường
 * "credentials" như lúc đăng ký, multer đọc ra, không nằm trong DTO
 */
export class ResubmitApplicationDto {
  @ApiProperty({ example: 'Trung tâm Anh ngữ ABC', minLength: 2, maxLength: 255 })
  @Trim()
  @IsString({ message: 'Đơn vị công tác phải là chuỗi ký tự' })
  @Length(2, 255, { message: 'Đơn vị công tác dài từ 2 đến 255 ký tự' })
  organization: string;

  @ApiProperty({ example: 'TOEIC Listening & Reading', minLength: 2, maxLength: 255 })
  @Trim()
  @IsString({ message: 'Chuyên môn phải là chuỗi ký tự' })
  @Length(2, 255, { message: 'Chuyên môn dài từ 2 đến 255 ký tự' })
  specialization: string;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: CREDENTIAL_LIMITS.maxFiles,
    description:
      'Mã các tệp của lần bị từ chối gần nhất muốn giữ lại (id trong credentialFiles). ' +
      'Gửi lặp lại trường cho nhiều tệp; tổng tệp giữ lại và tệp mới tối đa 3',
  })
  // Multipart: một giá trị thì là chuỗi, lặp lại trường thì là mảng; bỏ giá trị trùng
  @Transform(({ value }: { value: unknown }) =>
    value === undefined || value === '' ? [] : [...new Set([value].flat())],
  )
  @IsArray({ message: 'keepFileIds phải là danh sách' })
  @ArrayMaxSize(CREDENTIAL_LIMITS.maxFiles, {
    message: `Giữ lại tối đa ${CREDENTIAL_LIMITS.maxFiles} tệp`,
  })
  @IsUUID('all', { each: true, message: 'Mã tệp giữ lại không hợp lệ' })
  keepFileIds: string[] = [];
}

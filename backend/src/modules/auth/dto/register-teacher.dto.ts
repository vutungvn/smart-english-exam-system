import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import { Trim } from '../../../common/transforms/trim.transform.js';
import { RegisterDto } from './register.dto.js';

/**
 * Các trường chữ của form đăng ký giáo viên (multipart/form-data). Tệp minh chứng đi riêng ở
 * trường "credentials", multer đọc ra, không nằm trong DTO
 */
export class RegisterTeacherDto extends RegisterDto {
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
}

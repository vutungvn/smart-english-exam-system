import { ApiProperty } from '@nestjs/swagger';
import { TeacherApplicationStatus } from '../../generated/prisma/enums.js';

// Khai báo trước MyTeacherApplication: decorator của class đó tham chiếu tới class này khi nạp file
export class CredentialFileView {
  @ApiProperty({ example: 'Chung-chi-TOEIC.pdf', description: 'Tên tệp gốc lúc tải lên' })
  name: string;

  @ApiProperty({ enum: ['application/pdf', 'image/jpeg', 'image/png'] })
  contentType: string;

  @ApiProperty({ type: 'integer', example: 245760, description: 'Dung lượng (byte)' })
  size: number;

  @ApiProperty({
    example:
      '/api/v1/media/teacher-credentials/7b0c5d0e-1111-4c4b-9a5e-2f6a1c0d9e01_pdf?exp=…&sig=…',
    description:
      'URL có chữ ký, hết hạn sau khoảng 30 phút; hết hạn thì tải lại hồ sơ để lấy URL mới',
  })
  url: string;
}

/** Một lần gửi hồ sơ, xem bởi chính giáo viên gửi */
export class MyTeacherApplication {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: TeacherApplicationStatus, enumName: 'TeacherApplicationStatus' })
  status: TeacherApplicationStatus;

  @ApiProperty({ example: 'Trung tâm Anh ngữ ABC' })
  organization: string;

  @ApiProperty({ example: 'TOEIC Listening & Reading' })
  specialization: string;

  @ApiProperty({ type: [CredentialFileView] })
  credentialFiles: CredentialFileView[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Lý do từ chối, chỉ có khi status = REJECTED',
  })
  rejectReason: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  submittedAt: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reviewedAt: Date | null;
}

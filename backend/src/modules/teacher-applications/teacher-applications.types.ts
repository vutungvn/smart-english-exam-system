import { ApiProperty } from '@nestjs/swagger';
import { TeacherApplicationStatus, UserStatus } from '../../generated/prisma/enums.js';

// Khai báo trước MyTeacherApplication: decorator của class đó tham chiếu tới class này khi nạp file
export class CredentialFileView {
  @ApiProperty({
    format: 'uuid',
    description: 'Mã tệp, gửi trong keepFileIds để giữ lại tệp này khi gửi lại hồ sơ',
  })
  id: string;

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

// ---------------------------------------------------------------------------------------------
// Admin duyệt hồ sơ

/** Giáo viên gửi hồ sơ, hiện trong danh sách và trang duyệt của admin */
export class ApplicationTeacher {
  @ApiProperty({ format: 'uuid', description: 'Mã người dùng của giáo viên' })
  id: string;

  @ApiProperty({ example: 'Trần Thị B' })
  fullName: string;

  @ApiProperty({ example: 'giaovien@gmail.com' })
  email: string;

  @ApiProperty({ type: String, nullable: true })
  avatarUrl: string | null;

  @ApiProperty({
    enum: UserStatus,
    enumName: 'UserStatus',
    description: 'Trạng thái tài khoản (khác trạng thái hồ sơ): LOCKED vẫn duyệt được',
  })
  status: UserStatus;
}

export class ApplicationTeacherDetail extends ApplicationTeacher {
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  emailVerifiedAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time', description: 'Ngày đăng ký tài khoản' })
  createdAt: Date;
}

export class ApplicationReviewer {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Quản trị viên' })
  fullName: string;
}

/** Một dòng trong hàng chờ hoặc danh sách đã xét */
export class AdminTeacherApplicationListItem {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: TeacherApplicationStatus, enumName: 'TeacherApplicationStatus' })
  status: TeacherApplicationStatus;

  @ApiProperty({ example: 'Trung tâm Anh ngữ ABC' })
  organization: string;

  @ApiProperty({ example: 'TOEIC Listening & Reading' })
  specialization: string;

  @ApiProperty({ type: 'integer', example: 2, description: 'Số tệp minh chứng đã gửi' })
  fileCount: number;

  @ApiProperty({ type: String, format: 'date-time' })
  submittedAt: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reviewedAt: Date | null;

  @ApiProperty({ type: ApplicationTeacher })
  teacher: ApplicationTeacher;
}

/** Trang duyệt một hồ sơ: nội dung đã gửi, người xét, các lần gửi khác của giáo viên */
export class AdminTeacherApplicationDetail {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: TeacherApplicationStatus, enumName: 'TeacherApplicationStatus' })
  status: TeacherApplicationStatus;

  @ApiProperty({ example: 'Trung tâm Anh ngữ ABC' })
  organization: string;

  @ApiProperty({ example: 'TOEIC Listening & Reading' })
  specialization: string;

  @ApiProperty({
    type: [CredentialFileView],
    description: 'URL có chữ ký, hạn khoảng 30 phút',
  })
  credentialFiles: CredentialFileView[];

  @ApiProperty({ type: String, nullable: true, description: 'Chỉ có khi status = REJECTED' })
  rejectReason: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  submittedAt: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reviewedAt: Date | null;

  @ApiProperty({
    type: ApplicationReviewer,
    nullable: true,
    description: 'Admin đã duyệt/từ chối; null khi chưa xét hoặc tài khoản admin đó đã bị xóa',
  })
  reviewer: ApplicationReviewer | null;

  @ApiProperty({
    description: 'true: đang chờ và giáo viên đã xác minh email, admin duyệt/từ chối được',
  })
  reviewable: boolean;

  @ApiProperty({ type: ApplicationTeacherDetail })
  teacher: ApplicationTeacherDetail;

  @ApiProperty({
    type: [MyTeacherApplication],
    description: 'Các lần gửi khác của giáo viên này, mới nhất trước',
  })
  otherApplications: MyTeacherApplication[];
}

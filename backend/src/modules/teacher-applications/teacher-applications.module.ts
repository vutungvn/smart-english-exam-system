import { Module } from '@nestjs/common';
import { TeacherCredentialsService } from './teacher-credentials.service.js';

/**
 * Hồ sơ giáo viên: tệp minh chứng (dùng khi đăng ký ở AuthModule). Xem trạng thái, gửi lại hồ sơ
 * và admin duyệt/từ chối bổ sung vào module này ở các giai đoạn sau
 */
@Module({
  providers: [TeacherCredentialsService],
  exports: [TeacherCredentialsService],
})
export class TeacherApplicationsModule {}

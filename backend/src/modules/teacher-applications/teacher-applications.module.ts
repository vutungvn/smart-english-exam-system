import { Module } from '@nestjs/common';
import { TeacherApplicationsController } from './teacher-applications.controller.js';
import { TeacherApplicationsService } from './teacher-applications.service.js';
import { TeacherCredentialsService } from './teacher-credentials.service.js';

/**
 * Hồ sơ giáo viên: tệp minh chứng (dùng khi đăng ký ở AuthModule), giáo viên xem trạng thái hồ sơ.
 * Gửi lại hồ sơ và admin duyệt/từ chối bổ sung vào module này ở các giai đoạn sau
 */
@Module({
  controllers: [TeacherApplicationsController],
  providers: [TeacherCredentialsService, TeacherApplicationsService],
  exports: [TeacherCredentialsService],
})
export class TeacherApplicationsModule {}

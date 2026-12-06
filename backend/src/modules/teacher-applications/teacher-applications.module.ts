import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AdminTeacherApplicationsController } from './admin-teacher-applications.controller.js';
import { AdminTeacherApplicationsService } from './admin-teacher-applications.service.js';
import { TeacherApplicationNotifier } from './teacher-application-notifier.service.js';
import { TeacherApplicationsController } from './teacher-applications.controller.js';
import { TeacherApplicationsService } from './teacher-applications.service.js';
import { TeacherCredentialsService } from './teacher-credentials.service.js';

/**
 * Hồ sơ giáo viên: tệp minh chứng và báo admin có hồ sơ mới (AuthModule dùng khi đăng ký, xác minh
 * email), giáo viên xem trạng thái hồ sơ, admin duyệt/từ chối. Gửi lại hồ sơ bổ sung ở giai đoạn sau
 */
@Module({
  imports: [NotificationsModule],
  controllers: [TeacherApplicationsController, AdminTeacherApplicationsController],
  providers: [
    TeacherCredentialsService,
    TeacherApplicationsService,
    AdminTeacherApplicationsService,
    TeacherApplicationNotifier,
  ],
  exports: [TeacherCredentialsService, TeacherApplicationNotifier],
})
export class TeacherApplicationsModule {}

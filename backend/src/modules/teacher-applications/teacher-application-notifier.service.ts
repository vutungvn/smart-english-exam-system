import { Injectable, Logger } from '@nestjs/common';
import { RoleCode } from '../../common/constants/roles.js';
import {
  NotificationType,
  TeacherApplicationStatus,
  UserStatus,
} from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

/**
 * Báo admin khi có hồ sơ giáo viên mới vào hàng chờ duyệt. Không bao giờ ném lỗi: việc chính
 * (xác minh email, gửi lại hồ sơ) đã xong, thông báo hỏng chỉ ghi log
 */
@Injectable()
export class TeacherApplicationNotifier {
  private readonly logger = new Logger(TeacherApplicationNotifier.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Hồ sơ đang chờ mới nhất của giáo viên vừa sẵn sàng để duyệt: giáo viên mới xác minh email,
   * hoặc gửi lại hồ sơ sau khi bị từ chối (resubmitted)
   */
  async submitted(teacherId: string, { resubmitted = false } = {}): Promise<void> {
    try {
      const application = await this.prisma.teacherApplication.findFirst({
        where: { teacherId, status: TeacherApplicationStatus.PENDING },
        orderBy: { submittedAt: 'desc' },
        select: { id: true, teacher: { select: { user: { select: { fullName: true } } } } },
      });
      if (!application) return;

      const admins = await this.prisma.user.findMany({
        where: { role: { code: RoleCode.ADMIN }, status: UserStatus.ACTIVE },
        select: { id: true },
      });
      await Promise.all(
        admins.map(({ id }) =>
          this.notifications.notify(id, {
            type: NotificationType.TEACHER_APPLICATION_SUBMITTED,
            title: resubmitted ? 'Giáo viên gửi lại hồ sơ' : 'Có hồ sơ giáo viên mới',
            message: resubmitted
              ? `${application.teacher.user.fullName} vừa gửi lại hồ sơ sau khi bị từ chối, đang chờ duyệt.`
              : `${application.teacher.user.fullName} vừa gửi hồ sơ đăng ký giáo viên, đang chờ duyệt.`,
            data: { applicationId: application.id },
          }),
        ),
      );
    } catch (error) {
      this.logger.error(`Không báo được hồ sơ giáo viên mới: ${(error as Error).message}`);
    }
  }
}

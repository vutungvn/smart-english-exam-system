import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.js';
import { AllowPendingApproval } from '../../common/decorators/allow-pending-approval.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ApiListEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { TeacherApplicationsService } from './teacher-applications.service.js';
import { MyTeacherApplication } from './teacher-applications.types.js';

@ApiTags('Teacher Applications')
@ApiBearerAuth()
@Roles(RoleCode.TEACHER)
@Controller('teacher/applications')
export class TeacherApplicationsController {
  constructor(private readonly applications: TeacherApplicationsService) {}

  @Get()
  @AllowPendingApproval()
  @ApiOperation({
    summary: 'Hồ sơ duyệt giáo viên của tôi',
    description:
      'Các lần gửi hồ sơ, mới nhất trước; phần tử đầu là trạng thái hiện tại. Gọi được bằng phiên ' +
      'hạn chế của giáo viên chưa được duyệt. Tệp minh chứng kèm URL có chữ ký, hạn khoảng 30 phút.',
  })
  @ApiListEnvelope(MyTeacherApplication)
  listMyApplications(@CurrentUser() user: AuthUser): Promise<MyTeacherApplication[]> {
    return this.applications.listMine(user.id);
  }
}

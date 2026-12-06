import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import { Audit } from '../../common/decorators/audit.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UuidParam } from '../../common/pipes/uuid-param.pipe.js';
import { ApiEnvelope, ApiPaginatedEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { WithMeta } from '../../common/types/api-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import { AdminTeacherApplicationsService } from './admin-teacher-applications.service.js';
import { AdminApplicationQueryDto } from './dto/admin-application-query.dto.js';
import { RejectApplicationDto } from './dto/reject-application.dto.js';
import {
  AdminTeacherApplicationDetail,
  AdminTeacherApplicationListItem,
} from './teacher-applications.types.js';

const ApplicationId = UuidParam(ErrorCode.TEACHER_APPLICATION_NOT_FOUND);

// Duyệt giáo viên: dùng quyền quản lý người dùng (xem: user.VIEW, duyệt/từ chối: user.UPDATE)
@ApiTags('Admin Teacher Applications')
@ApiBearerAuth()
@Roles(RoleCode.ADMIN)
@Controller('admin/teacher-applications')
export class AdminTeacherApplicationsController {
  constructor(private readonly applications: AdminTeacherApplicationsService) {}

  @Get()
  @RequirePermission(PermissionModule.USER, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Hàng chờ duyệt hoặc danh sách hồ sơ giáo viên đã xét',
    description:
      'queue=PENDING: hồ sơ đang chờ của giáo viên đã xác minh email, cũ nhất trước. ' +
      'queue=REVIEWED: hồ sơ đã duyệt hoặc đã từ chối, mới xét nhất trước.',
  })
  @ApiPaginatedEnvelope(AdminTeacherApplicationListItem)
  listTeacherApplications(
    @Query() query: AdminApplicationQueryDto,
  ): Promise<WithMeta<AdminTeacherApplicationListItem[]>> {
    return this.applications.findAll(query);
  }

  @Get(':id')
  @RequirePermission(PermissionModule.USER, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Chi tiết một hồ sơ giáo viên',
    description: 'Tệp minh chứng kèm URL có chữ ký (hạn khoảng 30 phút), các lần gửi khác.',
  })
  @ApiEnvelope(AdminTeacherApplicationDetail)
  @ApiErrors(ErrorCode.TEACHER_APPLICATION_NOT_FOUND)
  getTeacherApplication(
    @Param('id', ApplicationId) id: string,
  ): Promise<AdminTeacherApplicationDetail> {
    return this.applications.findOne(id);
  }

  @Post(':id/approve')
  @RequirePermission(PermissionModule.USER, PermissionAction.UPDATE)
  @HttpCode(HttpStatus.OK)
  @Audit('teacher_application.approve')
  @ApiOperation({
    summary: 'Duyệt hồ sơ giáo viên',
    description:
      'Giáo viên được dùng khu giáo viên (tài khoản chờ duyệt chuyển ACTIVE, đang khóa thì giữ ' +
      'khóa) và nhận email báo kết quả.',
  })
  @ApiEnvelope(AdminTeacherApplicationDetail)
  @ApiErrors(
    ErrorCode.TEACHER_APPLICATION_NOT_FOUND,
    ErrorCode.TEACHER_APPLICATION_ALREADY_REVIEWED,
    ErrorCode.TEACHER_APPLICATION_EMAIL_UNVERIFIED,
  )
  approveTeacherApplication(
    @Param('id', ApplicationId) id: string,
    @CurrentUser() admin: AuthUser,
  ): Promise<AdminTeacherApplicationDetail> {
    return this.applications.approve(id, admin.id);
  }

  @Post(':id/reject')
  @RequirePermission(PermissionModule.USER, PermissionAction.UPDATE)
  @HttpCode(HttpStatus.OK)
  @Audit('teacher_application.reject')
  @ApiOperation({
    summary: 'Từ chối hồ sơ giáo viên',
    description:
      'Bắt buộc lý do 10–500 ký tự, gửi cho giáo viên qua email và trang trạng thái hồ sơ. ' +
      'Tài khoản vẫn ở trạng thái chờ duyệt.',
  })
  @ApiEnvelope(AdminTeacherApplicationDetail)
  @ApiErrors(
    ErrorCode.TEACHER_APPLICATION_NOT_FOUND,
    ErrorCode.TEACHER_APPLICATION_ALREADY_REVIEWED,
    ErrorCode.TEACHER_APPLICATION_EMAIL_UNVERIFIED,
  )
  rejectTeacherApplication(
    @Param('id', ApplicationId) id: string,
    @CurrentUser() admin: AuthUser,
    @Body() dto: RejectApplicationDto,
  ): Promise<AdminTeacherApplicationDetail> {
    return this.applications.reject(id, admin.id, dto);
  }
}

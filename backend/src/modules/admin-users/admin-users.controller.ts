import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.js';
import { Audit } from '../../common/decorators/audit.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UuidParam } from '../../common/pipes/uuid-param.pipe.js';
import { ApiEnvelope, ApiPaginatedEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { WithMeta } from '../../common/types/api-response.js';
import { LoginHistoryItem } from '../me/me.types.js';
import { AdminUsersService } from './admin-users.service.js';
import { AdminUserDetail, AdminUserListItem } from './admin-users.types.js';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto.js';
import { AdminUserQueryDto, ExportAdminUsersDto } from './dto/admin-user-query.dto.js';
import { EXPORT_CONTENT_TYPES, EXPORT_MAX_ROWS } from '../../common/export/tabular-export.js';
import { LockUserDto } from './dto/lock-user.dto.js';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import { Throttle } from '@nestjs/throttler';
import { API_THROTTLE } from '../../common/constants/throttle.js';

const UserId = UuidParam(ErrorCode.USER_NOT_FOUND);
const BINARY = { schema: { type: 'string', format: 'binary' } } as const;

@ApiTags('Admin Users')
@ApiBearerAuth()
@Roles(RoleCode.ADMIN)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Get()
  @RequirePermission(PermissionModule.USER, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Danh sách học viên, giáo viên (tìm kiếm, lọc, phân trang)',
    description: 'Tài khoản admin không nằm trong danh sách.',
  })
  @ApiPaginatedEnvelope(AdminUserListItem)
  listAdminUsers(@Query() query: AdminUserQueryDto): Promise<WithMeta<AdminUserListItem[]>> {
    return this.adminUsersService.findAll(query);
  }

  @Post('export')
  @Throttle({ default: API_THROTTLE.heavy })
  @RequirePermission(PermissionModule.USER, PermissionAction.VIEW)
  @HttpCode(HttpStatus.OK)
  @Audit('user.export')
  @ApiOperation({
    summary: 'Xuất danh sách học viên, giáo viên ra CSV hoặc Excel (SPRINT-70)',
    description: `Cùng bộ lọc và thứ tự với danh sách, tối đa ${EXPORT_MAX_ROWS} dòng.`,
  })
  @ApiProduces(EXPORT_CONTENT_TYPES.csv, EXPORT_CONTENT_TYPES.xlsx)
  @ApiOkResponse({
    description: 'Tệp .csv hoặc .xlsx',
    content: { [EXPORT_CONTENT_TYPES.csv]: BINARY, [EXPORT_CONTENT_TYPES.xlsx]: BINARY },
  })
  @ApiErrors(ErrorCode.EXPORT_TOO_LARGE)
  async exportAdminUsers(@Body() dto: ExportAdminUsersDto): Promise<StreamableFile> {
    const file = await this.adminUsersService.export(dto);
    return new StreamableFile(file.buffer, {
      type: file.contentType,
      disposition: `attachment; filename="${file.fileName}"`,
    });
  }

  @Get(':id')
  @RequirePermission(PermissionModule.USER, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Chi tiết một người dùng kèm hồ sơ theo vai trò' })
  @ApiEnvelope(AdminUserDetail)
  @ApiErrors(ErrorCode.USER_NOT_FOUND, ErrorCode.ADMIN_ACCOUNT_PROTECTED)
  getAdminUser(@Param('id', UserId) id: string): Promise<AdminUserDetail> {
    return this.adminUsersService.findOne(id);
  }

  @Patch(':id')
  @RequirePermission(PermissionModule.USER, PermissionAction.UPDATE)
  @Audit('user.update')
  @ApiOperation({
    summary: 'Sửa thông tin người dùng',
    description:
      'targetScore chỉ dành cho học viên; organization, specialization chỉ dành cho giáo viên.',
  })
  @ApiEnvelope(AdminUserDetail)
  @ApiErrors(
    ErrorCode.USER_NOT_FOUND,
    ErrorCode.ADMIN_ACCOUNT_PROTECTED,
    ErrorCode.VERSION_CONFLICT,
    { code: ErrorCode.BAD_REQUEST, message: 'Chỉ giáo viên mới có đơn vị công tác và chuyên môn' },
  )
  updateAdminUser(
    @Param('id', UserId) id: string,
    @Body() dto: AdminUpdateUserDto,
  ): Promise<AdminUserDetail> {
    return this.adminUsersService.update(id, dto);
  }

  @Post(':id/lock')
  @RequirePermission(PermissionModule.USER, PermissionAction.UPDATE)
  @HttpCode(HttpStatus.OK)
  @Audit('user.lock')
  @ApiOperation({
    summary: 'Khóa tài khoản',
    description: 'Đăng xuất người dùng khỏi mọi thiết bị ngay lập tức, kể cả access token còn hạn.',
  })
  @ApiEnvelope(AdminUserDetail)
  @ApiErrors(
    ErrorCode.USER_NOT_FOUND,
    ErrorCode.ADMIN_ACCOUNT_PROTECTED,
    ErrorCode.USER_ALREADY_LOCKED,
  )
  lockAdminUser(
    @Param('id', UserId) id: string,
    @Body() dto: LockUserDto,
  ): Promise<AdminUserDetail> {
    return this.adminUsersService.lock(id, dto);
  }

  @Post(':id/unlock')
  @RequirePermission(PermissionModule.USER, PermissionAction.UPDATE)
  @HttpCode(HttpStatus.OK)
  @Audit('user.unlock')
  @ApiOperation({
    summary: 'Mở khóa tài khoản',
    description:
      'Trạng thái sau khi mở: chưa xác minh email → PENDING_VERIFICATION; giáo viên chưa được ' +
      'duyệt → PENDING_APPROVAL; còn lại → ACTIVE.',
  })
  @ApiEnvelope(AdminUserDetail)
  @ApiErrors(ErrorCode.USER_NOT_FOUND, ErrorCode.ADMIN_ACCOUNT_PROTECTED, ErrorCode.USER_NOT_LOCKED)
  unlockAdminUser(@Param('id', UserId) id: string): Promise<AdminUserDetail> {
    return this.adminUsersService.unlock(id);
  }

  @Get(':id/login-history')
  @RequirePermission(PermissionModule.USER, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Lịch sử đăng nhập của người dùng, mới nhất trước' })
  @ApiPaginatedEnvelope(LoginHistoryItem)
  @ApiErrors(ErrorCode.USER_NOT_FOUND, ErrorCode.ADMIN_ACCOUNT_PROTECTED)
  getAdminUserLoginHistory(
    @Param('id', UserId) id: string,
    @Query() query: PaginationQueryDto,
  ): Promise<WithMeta<LoginHistoryItem[]>> {
    return this.adminUsersService.getLoginHistory(id, query);
  }
}

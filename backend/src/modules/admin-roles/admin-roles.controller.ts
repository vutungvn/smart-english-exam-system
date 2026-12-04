import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import { Audit } from '../../common/decorators/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UuidParam } from '../../common/pipes/uuid-param.pipe.js';
import { ApiEnvelope, ApiListEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import { AdminRolesService } from './admin-roles.service.js';
import { AdminRoleItem, RolePermissionMatrix } from './admin-roles.types.js';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto.js';

const RoleId = UuidParam(ErrorCode.ROLE_NOT_FOUND);

@ApiTags('Admin Roles')
@ApiBearerAuth()
@Roles(RoleCode.ADMIN)
@Controller('admin/roles')
export class AdminRolesController {
  constructor(private readonly roles: AdminRolesService) {}

  @Get()
  @RequirePermission(PermissionModule.ROLE, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Danh sách vai trò kèm số người dùng, số quyền đang bật' })
  @ApiListEnvelope(AdminRoleItem)
  listAdminRoles(): Promise<AdminRoleItem[]> {
    return this.roles.listRoles();
  }

  @Get(':id/permissions')
  @RequirePermission(PermissionModule.ROLE, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Ma trận quyền của vai trò',
    description: 'Hàng là phân hệ thuộc vai trò, cột là Xem/Thêm/Sửa/Xóa.',
  })
  @ApiEnvelope(RolePermissionMatrix)
  @ApiErrors(ErrorCode.ROLE_NOT_FOUND)
  getRolePermissions(@Param('id', RoleId) id: string): Promise<RolePermissionMatrix> {
    return this.roles.getMatrix(id);
  }

  @Put(':id/permissions')
  @RequirePermission(PermissionModule.ROLE, PermissionAction.UPDATE)
  @Audit('role.update')
  @ApiOperation({
    summary: 'Cập nhật ma trận quyền của vai trò',
    description:
      'Gửi toàn bộ quyền được bật. Có hiệu lực ngay với mọi người dùng của vai trò. ' +
      'Vai trò Quản trị viên cố định (403 ROLE_PERMISSIONS_FIXED).',
  })
  @ApiEnvelope(RolePermissionMatrix)
  @ApiErrors(
    ErrorCode.ROLE_NOT_FOUND,
    ErrorCode.ROLE_PERMISSIONS_FIXED,
    ErrorCode.VERSION_CONFLICT,
    {
      code: ErrorCode.VALIDATION_ERROR,
      details: [
        {
          field: 'permissions',
          message: '"Câu hỏi": cần quyền Xem trước khi cấp Thêm, Sửa hoặc Xóa',
        },
      ],
    },
  )
  updateRolePermissions(
    @Param('id', RoleId) id: string,
    @Body() dto: UpdateRolePermissionsDto,
  ): Promise<RolePermissionMatrix> {
    return this.roles.updateMatrix(id, dto);
  }
}

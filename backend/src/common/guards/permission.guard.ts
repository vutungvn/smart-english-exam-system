import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSION_CATALOG } from '../constants/permissions.js';
import {
  REQUIRE_PERMISSION_KEY,
  type RequiredPermission,
} from '../decorators/require-permission.decorator.js';
import { AppException } from '../errors/app.exception.js';
import { ErrorCode } from '../errors/error-codes.js';
import type { AuthenticatedRequest } from '../types/auth-user.js';
import { PermissionsService } from '../../infra/permissions/permissions.service.js';

const MODULE_OWNER = new Map(PERMISSION_CATALOG.map((def) => [def.module, def.role]));

/**
 * Chạy sau RolesGuard: vai trò quyết định khu vực được vào, ma trận quyền bật/tắt từng thao tác
 * bên trong khu vực đó. Quyền chỉ áp lên người dùng thuộc vai trò sở hữu phân hệ (ví dụ danh mục
 * đề thi không gắn @Roles: học viên cần attempt.view, vai trò khác đi qua như trước).
 * Đọc quyền mỗi request (cache Redis) nên admin lưu ma trận là có hiệu lực ngay, không chờ token mới
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<RequiredPermission | undefined>(
      REQUIRE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || context.getType() !== 'http') return true;

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user) throw new AppException(ErrorCode.FORBIDDEN);
    if (MODULE_OWNER.get(required.module) !== user.role) return true;

    if (!(await this.permissions.has(user.role, required.module, required.action))) {
      throw new AppException(ErrorCode.FORBIDDEN);
    }
    return true;
  }
}

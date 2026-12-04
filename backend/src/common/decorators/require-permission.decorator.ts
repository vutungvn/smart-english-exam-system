import { SetMetadata } from '@nestjs/common';
import type { PermissionAction } from '../../generated/prisma/enums.js';
import type { PermissionModule } from '../constants/permissions.js';

export const REQUIRE_PERMISSION_KEY = 'requirePermission';

export interface RequiredPermission {
  module: PermissionModule;
  action: PermissionAction;
}

/**
 * Route cần quyền (module, action) trong ma trận quyền (đặt trên controller hoặc method; method
 * ghi đè controller). PermissionGuard đọc metadata này, chạy sau RolesGuard. Quyền chỉ kiểm tra
 * với người dùng thuộc vai trò sở hữu phân hệ; quyền sở hữu tài nguyên vẫn kiểm tra trong Service.
 * Ví dụ lỗi 403 cho Swagger đã có từ @Roles đặt cùng controller
 */
export const RequirePermission = (
  module: PermissionModule,
  action: PermissionAction,
): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRE_PERMISSION_KEY, { module, action } satisfies RequiredPermission);

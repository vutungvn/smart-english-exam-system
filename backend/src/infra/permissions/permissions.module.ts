import { Global, Module } from '@nestjs/common';
import { PermissionsService } from './permissions.service.js';

// Global: PermissionGuard, cấp phiên đăng nhập (kèm danh sách quyền), API ma trận quyền đều dùng
@Global()
@Module({
  providers: [PermissionsService],
  exports: [PermissionsService],
})
export class PermissionsModule {}

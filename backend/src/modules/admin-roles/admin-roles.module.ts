import { Module } from '@nestjs/common';
import { AdminRolesController } from './admin-roles.controller.js';
import { AdminRolesService } from './admin-roles.service.js';

// Admin xem vai trò, xem và sửa ma trận quyền của Giáo viên, Học viên (Admin cố định)
@Module({
  controllers: [AdminRolesController],
  providers: [AdminRolesService],
})
export class AdminRolesModule {}

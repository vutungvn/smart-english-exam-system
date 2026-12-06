import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { TokenModule } from './token.module.js';
import { OneTimeTokenService } from './one-time-token.service.js';
import { AuthLimitService } from './auth-limit.service.js';
import { AUTH_THROTTLE } from './auth.constants.js';
import { GoogleOAuthService } from './google-oauth.service.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { PermissionGuard } from '../../common/guards/permission.guard.js';
import { TeacherApplicationsModule } from '../teacher-applications/teacher-applications.module.js';

@Module({
  imports: [
    TokenModule,
    // Bộ đếm trong bộ nhớ tiến trình; ThrottlerGuard chỉ gắn ở AuthController
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ...AUTH_THROTTLE.default }] }),
    // Lưu tệp minh chứng khi đăng ký giáo viên, báo admin khi hồ sơ vào hàng chờ duyệt
    TeacherApplicationsModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    OneTimeTokenService,
    AuthLimitService,
    GoogleOAuthService,
    // Guard toàn cục chạy theo thứ tự đăng ký: xác thực (ai?) rồi mới phân quyền (được làm gì?)
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // Sau vai trò: bật/tắt từng thao tác theo ma trận quyền
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
  // Module import AuthModule (quản lý người dùng, hồ sơ cá nhân) vẫn dùng được TokenService
  exports: [TokenModule],
})
export class AuthModule {}

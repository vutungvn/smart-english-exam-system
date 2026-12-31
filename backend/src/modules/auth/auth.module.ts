import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { TokenModule } from './token.module.js';
import { OneTimeTokenService } from './one-time-token.service.js';
import { AuthLimitService } from './auth-limit.service.js';
import { GoogleOAuthService } from './google-oauth.service.js';
import { API_THROTTLE } from '../../common/constants/throttle.js';
import { UserThrottlerGuard } from '../../common/guards/user-throttler.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { PermissionGuard } from '../../common/guards/permission.guard.js';
import { TeacherApplicationsModule } from '../teacher-applications/teacher-applications.module.js';

@Module({
  imports: [
    TokenModule,
    // Bộ đếm trong bộ nhớ tiến trình (backend chạy một bản); guard toàn cục UserThrottlerGuard dùng
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ...API_THROTTLE.default }] }),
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
    // Sau xác thực: đếm số request theo tài khoản, khách thì theo IP
    // (useExisting: test đăng nhập dồn dập thay được guard này bằng overrideProvider)
    UserThrottlerGuard,
    { provide: APP_GUARD, useExisting: UserThrottlerGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // Sau vai trò: bật/tắt từng thao tác theo ma trận quyền
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
  // Module import AuthModule (quản lý người dùng, hồ sơ cá nhân) vẫn dùng được TokenService
  exports: [TokenModule],
})
export class AuthModule {}

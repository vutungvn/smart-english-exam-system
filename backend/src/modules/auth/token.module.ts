import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TokenService } from './token.service.js';

/**
 * Ký, kiểm tra token và phiên đăng nhập. Tách khỏi AuthModule để module khác (thông báo realtime)
 * dùng TokenService mà không phải import AuthModule: AuthModule cần gửi thông báo (báo admin có hồ
 * sơ giáo viên mới), nếu NotificationsModule lại import AuthModule thì thành phụ thuộc vòng
 */
@Module({
  imports: [JwtModule.register({})],
  providers: [TokenService],
  exports: [TokenService],
})
export class TokenModule {}

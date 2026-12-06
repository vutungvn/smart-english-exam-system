import { Request } from 'express';
import { RoleCode } from '../constants/roles.js';

// Thông tin lấy từ access token, JwtAuthGuard gắn vào request.user
export interface AuthUser {
  id: string;
  role: RoleCode;
  /**
   * Tài khoản phải đổi mật khẩu (admin từ seed, tài khoản do admin tạo). Đổi mật khẩu xong backend
   * thu hồi mọi phiên, lần đăng nhập lại cấp token mới không còn cờ này
   */
  mustChangePassword?: boolean;
  /**
   * Giáo viên đã xác minh email nhưng chưa được admin duyệt: phiên hạn chế, chỉ gọi được route gắn
   * @AllowPendingApproval() (xem hồ sơ duyệt). Được duyệt rồi thì lần refresh kế tiếp cấp token đầy đủ
   */
  pendingApproval?: boolean;
}

export type AuthenticatedRequest = Request & { user?: AuthUser };

import { SetMetadata } from '@nestjs/common';

export const ALLOW_PENDING_APPROVAL_KEY = 'allowPendingApproval';

/**
 * Route vẫn gọi được bằng phiên hạn chế của giáo viên chưa được duyệt (xem trạng thái hồ sơ, gửi lại
 * hồ sơ). Các route khác JwtAuthGuard trả 403 AUTH_ACCOUNT_PENDING_APPROVAL.
 * Route @Public() (đăng nhập, làm mới token, đăng xuất) không bị chặn nên không cần gắn.
 */
export const AllowPendingApproval = (): MethodDecorator & ClassDecorator =>
  SetMetadata(ALLOW_PENDING_APPROVAL_KEY, true);

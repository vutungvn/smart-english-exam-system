import { ApiProperty } from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.js';
import { UserStatus } from '../../generated/prisma/enums.js';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

// Khai báo trước AuthSession: decorator của AuthSession tham chiếu tới class này ngay khi nạp file
export class AuthSessionUser {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'hocvien@gmail.com' })
  email: string;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  fullName: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Ảnh đại diện; tài khoản Google lấy ảnh từ Google, null thì FE hiện chữ cái đầu',
  })
  avatarUrl: string | null;

  @ApiProperty({ enum: RoleCode, enumName: 'RoleCode' })
  role: RoleCode;

  @ApiProperty({
    description: 'true: FE chuyển thẳng tới trang Đổi mật khẩu (admin mặc định từ seed)',
  })
  mustChangePassword: boolean;

  @ApiProperty({
    description:
      'true: giáo viên chưa được admin duyệt, phiên hạn chế; FE chỉ cho vào trang trạng thái hồ sơ, ' +
      'các API khác trả 403 AUTH_ACCOUNT_PENDING_APPROVAL',
  })
  pendingApproval: boolean;

  @ApiProperty({
    type: [String],
    example: ['question.view', 'question.create'],
    description:
      'Mã quyền theo ma trận quyền (<phân hệ>.<hành động>), FE dùng để ẩn menu, nút. ' +
      'Lấy lại mỗi lần refresh (tải lại trang); backend vẫn kiểm tra từng request',
  })
  permissions: string[];
}

/** Body trả về cho login và refresh */
export class AuthSession {
  @ApiProperty()
  accessToken: string;

  @ApiProperty({
    type: 'integer',
    example: 900,
    description: 'Số giây access token còn hiệu lực, FE dùng để biết khi nào cần làm mới',
  })
  expiresIn: number;

  @ApiProperty({ type: AuthSessionUser })
  user: AuthSessionUser;
}

/** Kết quả nội bộ của AuthService: refresh token đi riêng, controller đặt vào cookie httpOnly */
export interface IssuedSession extends AuthSession {
  refreshToken: string;
}

export class RegisterResult {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'hocvien@gmail.com' })
  email: string;

  @ApiProperty({ enum: UserStatus, enumName: 'UserStatus' })
  status: UserStatus;
}

export class VerifyEmailResult {
  @ApiProperty({
    enum: UserStatus,
    enumName: 'UserStatus',
    description:
      'Trạng thái tài khoản sau khi xác minh: học viên → ACTIVE, giáo viên chưa được duyệt → ' +
      'PENDING_APPROVAL (FE báo hồ sơ đang chờ duyệt thay vì mời đăng nhập)',
  })
  status: UserStatus;
}

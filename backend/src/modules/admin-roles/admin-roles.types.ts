import { ApiProperty } from '@nestjs/swagger';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import { PermissionAction } from '../../generated/prisma/enums.js';

// Khai báo class con trước class cha vì decorator của class cha tham chiếu tới chúng

export class AdminRoleItem {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: RoleCode, enumName: 'RoleCode' })
  code: RoleCode;

  @ApiProperty({ example: 'Giáo viên' })
  name: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ description: 'true: ma trận cố định, chỉ xem (Quản trị viên)' })
  fixed: boolean;

  @ApiProperty({ type: 'integer', example: 12 })
  userCount: number;

  @ApiProperty({ type: 'integer', example: 9, description: 'Số quyền đang bật' })
  grantedCount: number;

  @ApiProperty({ type: 'integer', example: 10, description: 'Số quyền có thể cấp cho vai trò' })
  totalCount: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Phiên bản ma trận, gửi lại khi lưu (khóa lạc quan)',
  })
  updatedAt: Date;
}

export class PermissionActionColumn {
  @ApiProperty({ enum: PermissionAction, enumName: 'PermissionAction' })
  action: PermissionAction;

  @ApiProperty({ example: 'Xem' })
  label: string;
}

export class PermissionCell {
  @ApiProperty({ enum: PermissionAction, enumName: 'PermissionAction' })
  action: PermissionAction;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'question.view',
    description: 'null: hành động không áp dụng cho phân hệ (ô hiện mờ)',
  })
  code: string | null;

  @ApiProperty()
  granted: boolean;
}

export class PermissionModuleRow {
  @ApiProperty({ enum: PermissionModule, enumName: 'PermissionModule' })
  module: PermissionModule;

  @ApiProperty({ example: 'Câu hỏi' })
  label: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ description: 'Quyền quản trị cốt lõi' })
  core: boolean;

  @ApiProperty({ type: [PermissionCell], description: 'Đủ 4 cột theo thứ tự actions' })
  cells: PermissionCell[];
}

export class RolePermissionMatrix {
  @ApiProperty({ type: AdminRoleItem })
  role: AdminRoleItem;

  @ApiProperty({ type: [PermissionActionColumn] })
  actions: PermissionActionColumn[];

  @ApiProperty({ type: [PermissionModuleRow], description: 'Chỉ các phân hệ thuộc vai trò' })
  modules: PermissionModuleRow[];
}

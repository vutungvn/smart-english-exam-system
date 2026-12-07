import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsDateString, IsString } from 'class-validator';
import { ALL_PERMISSIONS } from '../../../common/constants/permissions.js';

// DTO chỉ kiểm tra kiểu; quyền có tồn tại, có thuộc vai trò, có đủ quyền Xem kiểm tra ở
// permissionIssues (admin-roles.rules.ts)
export class UpdateRolePermissionsDto {
  @ApiProperty({
    type: [String],
    example: ['question.view', 'question.create', 'exam.view'],
    description: 'Toàn bộ mã quyền được bật của vai trò (thay thế ma trận hiện tại)',
  })
  @IsArray({ message: 'Danh sách quyền phải là mảng' })
  @ArrayMaxSize(ALL_PERMISSIONS.length, { message: 'Danh sách quyền quá dài' })
  @IsString({ each: true, message: 'Mã quyền phải là chuỗi' })
  permissions: string[];

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'updatedAt của vai trò lần đọc gần nhất; đã có người sửa sau đó thì trả 409',
  })
  @IsDateString({}, { message: 'updatedAt phải là thời điểm ISO 8601' })
  updatedAt: string;
}

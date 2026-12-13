import {
  buildExportFile,
  fileStamp,
  formatVnTime,
  toTable,
  type ExportColumn,
  type ExportFile,
  type ExportFormat,
} from '../../common/export/tabular-export.js';
import { ROLE_LABELS } from '../admin-audit-logs/audit-labels.js';
import type { UserStatus } from '../../generated/prisma/enums.js';
import type { AdminUserListItem } from './admin-users.types.js';

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  PENDING_VERIFICATION: 'Chờ xác minh email',
  PENDING_APPROVAL: 'Chờ duyệt',
  ACTIVE: 'Hoạt động',
  LOCKED: 'Đã khóa',
};

/** Cột tệp xuất danh sách người dùng: không có mật khẩu, token, ảnh đại diện */
const USER_COLUMNS: ExportColumn<AdminUserListItem>[] = [
  { header: 'Họ tên', width: 28, value: (user) => user.fullName },
  { header: 'Email', width: 32, value: (user) => user.email },
  { header: 'Vai trò', width: 14, value: (user) => ROLE_LABELS[user.role] },
  { header: 'Trạng thái', width: 20, value: (user) => USER_STATUS_LABELS[user.status] },
  {
    header: 'Xác minh email',
    width: 16,
    value: (user) => (user.emailVerifiedAt ? 'Đã xác minh' : 'Chưa xác minh'),
  },
  { header: 'Ngày tạo', width: 20, value: (user) => formatVnTime(user.createdAt) },
  {
    header: 'Đăng nhập gần nhất',
    width: 20,
    value: (user) => (user.lastLoginAt ? formatVnTime(user.lastLoginAt) : null),
  },
];

/** Tệp nguoi-dung-20261213-1403.xlsx: một sheet, CSV cùng nội dung */
export function buildUserExport(
  format: ExportFormat,
  users: AdminUserListItem[],
  now = new Date(),
): Promise<ExportFile> {
  const table = toTable('Người dùng', USER_COLUMNS, users);
  return buildExportFile({
    format,
    baseName: `nguoi-dung-${fileStamp(now)}`,
    sheets: [table],
    csvTable: table,
  });
}

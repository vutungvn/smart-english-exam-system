import type { RoleCode } from '../../common/constants/roles.js';
import {
  buildCsv,
  buildWorkbook,
  EXPORT_CONTENT_TYPES,
  EXPORT_MAX_ROWS,
  fileStamp,
  formatVnTime,
  toTable,
  type ExportColumn,
  type ExportTable,
} from '../../common/export/tabular-export.js';
import { actionLabel, entityLabel, ROLE_LABELS } from './audit-labels.js';
import type { AuditExportFormat } from './dto/audit-log-filter.dto.js';

// Giữ tên cũ cho code và test đang dùng; phần chung nằm ở common/export
export { csvCell, formatVnTime } from '../../common/export/tabular-export.js';

/** Số dòng tối đa một lần xuất (xuất đồng bộ, D9) */
export const AUDIT_EXPORT_MAX_ROWS = EXPORT_MAX_ROWS;

export const AUDIT_EXPORT_CONTENT_TYPES: Record<AuditExportFormat, string> = EXPORT_CONTENT_TYPES;

export interface AuditExportRow {
  createdAt: Date;
  action: string;
  entity: string;
  entityId: string | null;
  ipAddress: string | null;
  actor: { fullName: string; email: string; role: RoleCode } | null;
}

const COLUMNS: ExportColumn<AuditExportRow>[] = [
  { header: 'Thời điểm', width: 20, value: (row) => formatVnTime(row.createdAt) },
  {
    header: 'Người thực hiện',
    width: 28,
    value: (row) => row.actor?.fullName ?? '(tài khoản đã xóa)',
  },
  { header: 'Email', width: 32, value: (row) => row.actor?.email ?? '' },
  { header: 'Vai trò', width: 16, value: (row) => (row.actor ? ROLE_LABELS[row.actor.role] : '') },
  { header: 'Mã hành động', width: 22, value: (row) => row.action },
  { header: 'Hành động', width: 36, value: (row) => actionLabel(row.action) },
  { header: 'Đối tượng', width: 26, value: (row) => entityLabel(row.entity) },
  { header: 'Mã đối tượng', width: 38, value: (row) => row.entityId ?? '' },
  { header: 'Địa chỉ IP', width: 18, value: (row) => row.ipAddress ?? '' },
];

function auditTable(rows: AuditExportRow[]): ExportTable {
  return toTable('nhat-ky', COLUMNS, rows);
}

/** CSV có BOM UTF-8 để Excel đọc đúng tiếng Việt, xuống dòng CRLF theo RFC 4180 */
export function buildAuditCsv(rows: AuditExportRow[]): Buffer {
  return buildCsv(auditTable(rows));
}

export function buildAuditWorkbook(rows: AuditExportRow[]): Promise<Buffer> {
  return buildWorkbook([auditTable(rows)]);
}

export function buildAuditExport(
  format: AuditExportFormat,
  rows: AuditExportRow[],
): Promise<Buffer> {
  return format === 'csv' ? Promise.resolve(buildAuditCsv(rows)) : buildAuditWorkbook(rows);
}

/** Tên tệp theo giờ Việt Nam: audit-logs-20261122-1403.xlsx */
export function auditExportFileName(format: AuditExportFormat, now = new Date()): string {
  return `audit-logs-${fileStamp(now)}.${format}`;
}

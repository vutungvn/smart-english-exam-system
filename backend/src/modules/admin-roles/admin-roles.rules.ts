import {
  findPermission,
  PERMISSION_ACTION_LABELS,
  PERMISSION_CATALOG,
  permissionCode,
} from '../../common/constants/permissions.js';
import type { RoleCode } from '../../common/constants/roles.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import type { AuditSnapshot } from '../../infra/audit/audit-context.js';

export interface FieldIssue {
  field: string;
  message: string;
}

const FIELD = 'permissions';

/** "Câu hỏi: Xóa" */
export function permissionLabel(code: string): string {
  const item = findPermission(code);
  if (!item) return code;
  const def = PERMISSION_CATALOG.find((entry) => entry.module === item.module);
  return `${def?.label ?? item.module}: ${PERMISSION_ACTION_LABELS[item.action]}`;
}

/**
 * Lỗi của ma trận gửi lên cho một vai trò: quyền không tồn tại, quyền của vai trò khác, có
 * Thêm/Sửa/Xóa mà thiếu Xem (với phân hệ có Xem). Rỗng là hợp lệ
 */
export function permissionIssues(role: RoleCode, codes: string[]): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const selected = new Set(codes);

  for (const code of selected) {
    const item = findPermission(code);
    if (!item) {
      issues.push({ field: FIELD, message: `Quyền "${code}" không tồn tại` });
    } else if (item.role !== role) {
      issues.push({
        field: FIELD,
        message: `Quyền "${permissionLabel(code)}" không cấp được cho vai trò này`,
      });
    }
  }

  for (const def of PERMISSION_CATALOG) {
    if (def.role !== role || !def.actions.includes(PermissionAction.VIEW)) continue;
    const viewCode = permissionCode(def.module, PermissionAction.VIEW);
    const missingView = def.actions.some(
      (action) =>
        action !== PermissionAction.VIEW && selected.has(permissionCode(def.module, action)),
    );
    if (missingView && !selected.has(viewCode)) {
      issues.push({
        field: FIELD,
        message: `"${def.label}": cần quyền Xem trước khi cấp Thêm, Sửa hoặc Xóa`,
      });
    }
  }

  return issues;
}

/** Quyền được bật thêm, bị tắt đi (đã sắp xếp) */
export function permissionDiff(
  before: string[],
  after: string[],
): { granted: string[]; revoked: string[] } {
  const previous = new Set(before);
  const next = new Set(after);
  return {
    granted: [...next].filter((code) => !previous.has(code)).sort(),
    revoked: [...previous].filter((code) => !next.has(code)).sort(),
  };
}

/** Ghi vào nhật ký: mỗi quyền thay đổi là một dòng "Câu hỏi: Xóa" → Có/Không */
export function permissionAuditDiff(diff: { granted: string[]; revoked: string[] }): {
  before: AuditSnapshot;
  after: AuditSnapshot;
} {
  const before: Record<string, string> = {};
  const after: Record<string, string> = {};
  for (const code of diff.granted) {
    before[permissionLabel(code)] = 'Không';
    after[permissionLabel(code)] = 'Có';
  }
  for (const code of diff.revoked) {
    before[permissionLabel(code)] = 'Có';
    after[permissionLabel(code)] = 'Không';
  }
  return { before, after };
}

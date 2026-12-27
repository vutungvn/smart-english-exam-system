import type { PermissionModuleRow, RoleCode } from '@/api/generated';
import { msg, t } from '@/i18n';

export const ROLE_TONES: Record<RoleCode, string> = {
  STUDENT: 'bg-accent text-brand',
  TEACHER: 'bg-skill-speaking-soft text-skill-speaking-ink',
  ADMIN: 'bg-warning-soft text-on-warning-soft',
};

/** Các mã quyền có trong một phân hệ (bỏ ô không áp dụng) */
function moduleCodes(row: PermissionModuleRow): string[] {
  return row.cells.flatMap((cell) => (cell.code ? [cell.code] : []));
}

function viewCode(row: PermissionModuleRow): string | null {
  return row.cells.find((cell) => cell.action === 'VIEW')?.code ?? null;
}

/**
 * Tích/bỏ một ô theo quy tắc "Xem là điều kiện": tích Thêm/Sửa/Xóa thì tự tích Xem,
 * bỏ Xem thì bỏ luôn các hành động khác của phân hệ
 */
export function toggleCode(
  selected: ReadonlySet<string>,
  row: PermissionModuleRow,
  code: string,
): Set<string> {
  const next = new Set(selected);
  const view = viewCode(row);
  if (next.has(code)) {
    next.delete(code);
    if (code === view) moduleCodes(row).forEach((item) => next.delete(item));
  } else {
    next.add(code);
    if (view) next.add(view);
  }
  return next;
}

/** Quyền bật thêm, tắt đi so với bản đã lưu */
export function diffCodes(
  saved: ReadonlySet<string>,
  selected: ReadonlySet<string>,
): { granted: string[]; revoked: string[] } {
  return {
    granted: [...selected].filter((code) => !saved.has(code)),
    revoked: [...saved].filter((code) => !selected.has(code)),
  };
}

/** "Câu hỏi: Xóa" từ mã quyền, theo nhãn của ma trận */
export function codeLabel(rows: PermissionModuleRow[], code: string): string {
  for (const row of rows) {
    const cell = row.cells.find((item) => item.code === code);
    if (cell) return `${t(row.label)}: ${t(ACTION_LABELS[cell.action])}`;
  }
  return code;
}

const ACTION_LABELS = {
  VIEW: msg('Xem'),
  CREATE: msg('Thêm'),
  UPDATE: msg('Sửa'),
  DELETE: msg('Xóa'),
} as const;

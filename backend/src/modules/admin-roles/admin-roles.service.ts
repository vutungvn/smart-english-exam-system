import { Injectable } from '@nestjs/common';
import {
  ALL_PERMISSIONS,
  catalogCodesOf,
  findPermission,
  isFixedRole,
  PERMISSION_ACTION_LABELS,
  PERMISSION_ACTIONS,
  PERMISSION_CATALOG,
  permissionCode,
} from '../../common/constants/permissions.js';
import type { RoleCode } from '../../common/constants/roles.js';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditContext } from '../../infra/audit/audit-context.js';
import { PermissionsService } from '../../infra/permissions/permissions.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { permissionAuditDiff, permissionDiff, permissionIssues } from './admin-roles.rules.js';
import type { AdminRoleItem, RolePermissionMatrix } from './admin-roles.types.js';
import type { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto.js';

const roleSelect = {
  id: true,
  code: true,
  name: true,
  description: true,
  updatedAt: true,
  _count: { select: { users: true } },
  rolePermissions: { select: { permission: { select: { code: true } } } },
} satisfies Prisma.RoleSelect;

type RoleRow = Prisma.RoleGetPayload<{ select: typeof roleSelect }>;

// Thứ tự hiển thị: Học viên, Giáo viên, Quản trị viên
const ROLE_ORDER: string[] = ['STUDENT', 'TEACHER', 'ADMIN'];

@Injectable()
export class AdminRolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly audit: AuditContext,
  ) {}

  async listRoles(): Promise<AdminRoleItem[]> {
    const rows = await this.prisma.role.findMany({ select: roleSelect });
    return rows
      .sort((a, b) => ROLE_ORDER.indexOf(a.code) - ROLE_ORDER.indexOf(b.code))
      .map((row) => this.toItem(row));
  }

  async getMatrix(id: string): Promise<RolePermissionMatrix> {
    return this.toMatrix(await this.findRoleOrThrow(id));
  }

  /** Thay toàn bộ ma trận của vai trò; không có gì thay đổi thì không ghi nhật ký */
  async updateMatrix(id: string, dto: UpdateRolePermissionsDto): Promise<RolePermissionMatrix> {
    const role = await this.findRoleOrThrow(id);
    const code = role.code as RoleCode;
    if (isFixedRole(code)) throw new AppException(ErrorCode.ROLE_PERMISSIONS_FIXED);

    const next = [...new Set(dto.permissions)];
    const issues = permissionIssues(code, next);
    if (issues.length > 0) throw new AppException(ErrorCode.VALIDATION_ERROR, undefined, issues);

    const diff = permissionDiff(this.grantedCodes(role), next);
    if (diff.granted.length === 0 && diff.revoked.length === 0) {
      this.audit.skip();
      return this.toMatrix(role);
    }

    await this.prisma.$transaction(async (tx) => {
      // Khóa lạc quan trên updatedAt của vai trò: tab khác đã lưu thì 409
      const { count } = await tx.role.updateMany({
        where: { id, updatedAt: new Date(dto.updatedAt) },
        data: { updatedAt: new Date() },
      });
      if (count === 0) throw new AppException(ErrorCode.VERSION_CONFLICT);

      if (diff.revoked.length > 0) {
        await tx.rolePermission.deleteMany({
          where: { roleId: id, permission: { code: { in: diff.revoked } } },
        });
      }
      for (const grantedCode of diff.granted) {
        // upsert: quyền mới khai báo trong danh mục nhưng chưa chạy seed vẫn bật được
        const item = findPermission(grantedCode)!;
        const permission = await tx.permission.upsert({
          where: { code: grantedCode },
          update: {},
          create: { code: grantedCode, module: item.module, action: item.action },
          select: { id: true },
        });
        await tx.rolePermission.create({ data: { roleId: id, permissionId: permission.id } });
      }
    });
    await this.permissions.invalidate(code);

    const { before, after } = permissionAuditDiff(diff);
    this.audit.setBefore(before);
    this.audit.setAfter(after);
    this.audit.setMeta({ role: code });

    return this.getMatrix(id);
  }

  private async findRoleOrThrow(id: string): Promise<RoleRow> {
    const role = await this.prisma.role.findUnique({ where: { id }, select: roleSelect });
    if (!role) throw new AppException(ErrorCode.ROLE_NOT_FOUND);
    return role;
  }

  /** Quyền đang bật; vai trò cố định luôn đủ quyền theo danh mục như PermissionsService */
  private grantedCodes(role: RoleRow): string[] {
    const code = role.code as RoleCode;
    if (isFixedRole(code)) return catalogCodesOf(code);
    return role.rolePermissions
      .map(({ permission }) => permission.code)
      .filter((item) => findPermission(item)?.role === code);
  }

  private toItem(role: RoleRow): AdminRoleItem {
    const code = role.code as RoleCode;
    return {
      id: role.id,
      code,
      name: role.name,
      description: role.description,
      fixed: isFixedRole(code),
      userCount: role._count.users,
      grantedCount: this.grantedCodes(role).length,
      totalCount: ALL_PERMISSIONS.filter((item) => item.role === code).length,
      updatedAt: role.updatedAt,
    };
  }

  private toMatrix(role: RoleRow): RolePermissionMatrix {
    const granted = new Set(this.grantedCodes(role));
    return {
      role: this.toItem(role),
      actions: PERMISSION_ACTIONS.map((action) => ({
        action,
        label: PERMISSION_ACTION_LABELS[action],
      })),
      modules: PERMISSION_CATALOG.filter((def) => def.role === role.code).map((def) => ({
        module: def.module,
        label: def.label,
        description: def.description,
        core: def.core ?? false,
        cells: PERMISSION_ACTIONS.map((action) => {
          const available = def.actions.includes(action);
          const cellCode = available ? permissionCode(def.module, action) : null;
          return { action, code: cellCode, granted: cellCode !== null && granted.has(cellCode) };
        }),
      })),
    };
  }
}

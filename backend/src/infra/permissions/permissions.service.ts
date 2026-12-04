import { Injectable } from '@nestjs/common';
import {
  catalogCodesOf,
  findPermission,
  isFixedRole,
  permissionCode,
  type PermissionModule,
} from '../../common/constants/permissions.js';
import type { RoleCode } from '../../common/constants/roles.js';
import type { PermissionAction } from '../../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';

const CACHE_PREFIX = 'permissions:role:';
// Lưu ma trận thì xóa cache ngay; TTL chỉ để seed (chạy ở tiến trình khác) bổ sung quyền mới
// cũng có hiệu lực sau vài phút
const CACHE_TTL_SECONDS = 300;

/** Quyền hiện có của từng vai trò, đọc từ role_permissions (cache Redis theo vai trò) */
@Injectable()
export class PermissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** Mã quyền (question.view...) của vai trò; vai trò cố định (Admin) luôn đủ quyền theo danh mục */
  async codesOf(role: RoleCode): Promise<string[]> {
    if (isFixedRole(role)) return catalogCodesOf(role);

    const key = CACHE_PREFIX + role;
    const hit = await this.redis.get(key);
    if (hit) return JSON.parse(hit) as string[];

    const rows = await this.prisma.rolePermission.findMany({
      where: { role: { code: role } },
      select: { permission: { select: { code: true } } },
    });
    // Bỏ quyền lạ (không có trong danh mục hoặc của vai trò khác) nếu DB bị sửa tay
    const codes = rows
      .map((row) => row.permission.code)
      .filter((code) => findPermission(code)?.role === role)
      .sort();
    await this.redis.set(key, JSON.stringify(codes), 'EX', CACHE_TTL_SECONDS);
    return codes;
  }

  async has(role: RoleCode, module: PermissionModule, action: PermissionAction): Promise<boolean> {
    return (await this.codesOf(role)).includes(permissionCode(module, action));
  }

  /** Gọi sau khi ma trận của vai trò thay đổi: lượt request kế tiếp đọc lại từ DB */
  async invalidate(role: RoleCode): Promise<void> {
    await this.redis.del(CACHE_PREFIX + role);
  }
}

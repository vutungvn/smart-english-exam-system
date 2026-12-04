import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { RoleCode } from '../../src/common/constants/roles.js';
import { ALL_PERMISSIONS, isFixedRole } from '../../src/common/constants/permissions.js';

const ROLES = [
  {
    code: RoleCode.STUDENT,
    name: 'Học viên',
    description: 'Luyện thi, làm bài, xem kết quả và gợi ý học tập',
  },
  {
    code: RoleCode.TEACHER,
    name: 'Giáo viên',
    description: 'Quản lý ngân hàng câu hỏi và đề thi',
  },
  {
    code: RoleCode.ADMIN,
    name: 'Quản trị viên',
    description: 'Quản trị người dùng, phân quyền và cấu hình hệ thống',
  },
];

export async function seedRoles(prisma: PrismaClient): Promise<void> {
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description },
      create: role,
    });
  }
  console.log(`• Vai trò: ${ROLES.map((role) => role.code).join(', ')}`);
}

/**
 * Danh mục quyền (PERMISSION_CATALOG) và ma trận mặc định. Chạy lại không ghi đè thay đổi của admin:
 * chỉ quyền lần đầu xuất hiện mới được cấp mặc định cho vai trò sở hữu; quyền admin đã tắt giữ nguyên.
 * Vai trò cố định (Quản trị viên) luôn được cấp đủ. Chạy sau seedRoles
 */
export async function seedPermissions(prisma: PrismaClient): Promise<void> {
  const roles = await prisma.role.findMany({ select: { id: true, code: true } });
  const roleIds = new Map(roles.map((role) => [role.code, role.id]));
  let created = 0;

  for (const item of ALL_PERMISSIONS) {
    const roleId = roleIds.get(item.role);
    if (!roleId) throw new Error(`Thiếu vai trò ${item.role}, chạy seedRoles trước`);

    const existing = await prisma.permission.findUnique({
      where: { code: item.code },
      select: { id: true },
    });
    const permission =
      existing ??
      (await prisma.permission.create({
        data: { code: item.code, module: item.module, action: item.action },
        select: { id: true },
      }));
    if (!existing) created++;

    if (!existing || isFixedRole(item.role)) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId: permission.id } },
        update: {},
        create: { roleId, permissionId: permission.id },
      });
    }
  }
  console.log(`• Quyền: ${ALL_PERMISSIONS.length} (mới ${created})`);
}

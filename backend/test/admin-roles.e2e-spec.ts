import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { catalogCodesOf } from '../src/common/constants/permissions.js';
import { RoleCode } from '../src/common/constants/roles.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import type {
  AdminRoleItem,
  RolePermissionMatrix,
} from '../src/modules/admin-roles/admin-roles.types.js';
import type { AuthSession } from '../src/modules/auth/auth.types.js';
import {
  api,
  createAdmin,
  createUser,
  createTestApp,
  data,
  errorOf,
  login,
  PASSWORD,
} from './e2e/helpers.js';

const granted = (matrix: RolePermissionMatrix) =>
  matrix.modules
    .flatMap((row) => row.cells)
    .filter((cell) => cell.granted)
    .map((cell) => cell.code!);

describe('Vai trò & ma trận quyền /admin/roles (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminId: string;
  let admin: ReturnType<typeof api>;
  let teacher: ReturnType<typeof api>;
  let teacherEmail: string;
  let student: ReturnType<typeof api>;
  let roleIds: Record<RoleCode, string>;

  const matrixOf = async (role: RoleCode) =>
    data<RolePermissionMatrix>(await admin.get(`/admin/roles/${roleIds[role]}/permissions`));

  const save = async (role: RoleCode, permissions: string[]) => {
    const { role: current } = await matrixOf(role);
    return admin.put(`/admin/roles/${roleIds[role]}/permissions`, {
      permissions,
      updatedAt: current.updatedAt,
    });
  };

  const without = (role: RoleCode, ...codes: string[]) =>
    catalogCodesOf(role).filter((code) => !codes.includes(code));

  /** Trả cả hai vai trò về ma trận mặc định (các tệp e2e khác cần đủ quyền) */
  const resetAll = async () => {
    for (const role of [RoleCode.TEACHER, RoleCode.STUDENT]) {
      await save(role, catalogCodesOf(role));
    }
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    const adminUser = await createAdmin(prisma);
    adminId = adminUser.id;
    admin = api(app, await login(app, adminUser.email));
    teacherEmail = (await createUser(prisma, RoleCode.TEACHER)).email;
    teacher = api(app, await login(app, teacherEmail));
    student = api(app, await login(app, (await createUser(prisma, RoleCode.STUDENT)).email));

    const roles = data<AdminRoleItem[]>(await admin.get('/admin/roles'));
    roleIds = Object.fromEntries(roles.map((role) => [role.code, role.id])) as Record<
      RoleCode,
      string
    >;
  });

  beforeEach(resetAll);

  afterAll(async () => {
    await resetAll();
    await app.close();
  });

  it('danh sách 3 vai trò: Học viên, Giáo viên, Quản trị viên; Admin cố định', async () => {
    const roles = data<AdminRoleItem[]>(await admin.get('/admin/roles'));
    expect(roles.map((role) => [role.code, role.fixed])).toEqual([
      [RoleCode.STUDENT, false],
      [RoleCode.TEACHER, false],
      [RoleCode.ADMIN, true],
    ]);
    for (const role of roles) expect(role.grantedCount).toBe(role.totalCount);
  });

  it('ma trận mặc định khớp danh mục, chỉ gồm phân hệ của vai trò, đủ 4 cột', async () => {
    const matrix = await matrixOf(RoleCode.TEACHER);
    expect(matrix.modules.map((row) => row.module)).toEqual(['question', 'exam', 'grading']);
    expect(matrix.modules.every((row) => row.cells.length === 4)).toBe(true);
    expect(granted(matrix).sort()).toEqual(catalogCodesOf(RoleCode.TEACHER).sort());
    // Chấm bài không có Thêm/Xóa: ô mờ
    const grading = matrix.modules.find((row) => row.module === 'grading')!;
    expect(grading.cells.map((cell) => cell.code)).toEqual([
      'grading.view',
      null,
      'grading.update',
      null,
    ]);
  });

  it('giáo viên, học viên → 403; khách → 401', async () => {
    for (const client of [teacher, student]) {
      expect((await client.get('/admin/roles')).status).toBe(403);
      expect((await client.get(`/admin/roles/${roleIds.TEACHER}/permissions`)).status).toBe(403);
    }
    expect((await api(app).get('/admin/roles')).status).toBe(401);
  });

  it('vai trò không tồn tại → 404 ROLE_NOT_FOUND', async () => {
    for (const id of ['khong-phai-uuid', '00000000-0000-4000-8000-000000000000']) {
      const res = await admin.get(`/admin/roles/${id}/permissions`);
      expect(res.status).toBe(404);
      expect(errorOf(res).code).toBe('ROLE_NOT_FOUND');
    }
  });

  it('ma trận Admin chỉ xem: gọi thẳng API sửa → 403 ROLE_PERMISSIONS_FIXED', async () => {
    const res = await save(RoleCode.ADMIN, []);
    expect(res.status).toBe(403);
    expect(errorOf(res).code).toBe('ROLE_PERMISSIONS_FIXED');
  });

  it('từ chối quyền của vai trò khác, quyền lạ, thiếu Xem', async () => {
    const cases = [
      [...catalogCodesOf(RoleCode.TEACHER), 'user.update'],
      [...catalogCodesOf(RoleCode.TEACHER), 'question.export'],
      without(RoleCode.TEACHER, 'exam.view'),
    ];
    for (const permissions of cases) {
      const res = await save(RoleCode.TEACHER, permissions);
      expect(res.status).toBe(400);
      expect(errorOf(res)).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field: 'permissions' }],
      });
    }
    expect(granted(await matrixOf(RoleCode.TEACHER)).length).toBe(
      catalogCodesOf(RoleCode.TEACHER).length,
    );
  });

  it('tắt "Câu hỏi: Thêm" → giáo viên bị chặn tạo, nhập Excel; vẫn xem được; bật lại dùng ngay', async () => {
    const res = await save(RoleCode.TEACHER, without(RoleCode.TEACHER, 'question.create'));
    expect(res.status).toBe(200);

    expect((await teacher.post('/teacher/questions', {})).status).toBe(403);
    expect((await teacher.get('/teacher/questions/import/template')).status).toBe(403);
    expect((await teacher.get('/teacher/questions')).status).toBe(200);

    // Không cần đăng nhập lại: cùng access token
    await save(RoleCode.TEACHER, catalogCodesOf(RoleCode.TEACHER));
    expect((await teacher.get('/teacher/questions/import/template')).status).toBe(200);
  });

  it('tắt "Kết quả & tiến độ" → học viên bị chặn lịch sử, tiến độ; danh mục đề vẫn xem được', async () => {
    await save(RoleCode.STUDENT, without(RoleCode.STUDENT, 'result.view'));
    expect((await student.get('/me/attempts')).status).toBe(403);
    expect((await student.get('/me/progress/skills')).status).toBe(403);
    expect((await student.get('/exams')).status).toBe(200);
    // Giáo viên, admin không bị ma trận học viên ảnh hưởng
    expect((await teacher.get('/exams')).status).toBe(200);
  });

  it('phiên đăng nhập kèm danh sách quyền mới nhất', async () => {
    await save(RoleCode.TEACHER, without(RoleCode.TEACHER, 'exam.delete'));
    const res = await api(app).post('/auth/login', { email: teacherEmail, password: PASSWORD });
    const { user } = data<AuthSession>(res);
    expect(user.permissions).not.toContain('exam.delete');
    expect(user.permissions).toContain('exam.update');
  });

  it('khóa lạc quan: lưu bằng updatedAt cũ → 409 VERSION_CONFLICT', async () => {
    const { role } = await matrixOf(RoleCode.TEACHER);
    const first = await admin.put(`/admin/roles/${roleIds.TEACHER}/permissions`, {
      permissions: without(RoleCode.TEACHER, 'exam.delete'),
      updatedAt: role.updatedAt,
    });
    expect(first.status).toBe(200);
    const second = await admin.put(`/admin/roles/${roleIds.TEACHER}/permissions`, {
      permissions: without(RoleCode.TEACHER, 'question.delete'),
      updatedAt: role.updatedAt,
    });
    expect(second.status).toBe(409);
    expect(errorOf(second).code).toBe('VERSION_CONFLICT');
  });

  it('nhật ký: 1 dòng ghi quyền bật/tắt; lưu không đổi gì thì không ghi', async () => {
    const count = () => prisma.auditLog.count({ where: { actorId: adminId, entity: 'role' } });
    const before = await count();

    await save(RoleCode.TEACHER, without(RoleCode.TEACHER, 'question.delete'));
    const log = await prisma.auditLog.findFirstOrThrow({
      where: { actorId: adminId, entity: 'role' },
      orderBy: { createdAt: 'desc' },
    });
    expect(log).toMatchObject({
      action: 'role.update',
      entityId: roleIds.TEACHER,
      before: { 'Câu hỏi: Xóa': 'Có' },
      after: { 'Câu hỏi: Xóa': 'Không' },
      meta: { role: RoleCode.TEACHER },
    });

    const same = await save(RoleCode.TEACHER, without(RoleCode.TEACHER, 'question.delete'));
    expect(same.status).toBe(200);
    expect(await count()).toBe(before + 1);
  });
});

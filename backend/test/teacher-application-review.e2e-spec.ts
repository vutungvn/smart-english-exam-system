import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UserThrottlerGuard } from '../src/common/guards/user-throttler.guard.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { RoleCode } from '../src/common/constants/roles.js';
import {
  NotificationType,
  TeacherApplicationStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';
import { MailService } from '../src/infra/mail/mail.service.js';
import type { MailMessage } from '../src/infra/mail/mail.types.js';
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { StorageService } from '../src/infra/storage/storage.service.js';
import { hashPassword } from '../src/modules/auth/password.js';
import type { CredentialFile } from '../src/modules/teacher-applications/teacher-credentials.js';
import { api, createAdmin, createUser, data, errorOf, login, PASSWORD } from './e2e/helpers.js';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

interface ListItem {
  id: string;
  status: TeacherApplicationStatus;
  fileCount: number;
  teacher: { id: string; fullName: string; email: string; status: UserStatus };
}

interface Detail {
  id: string;
  status: TeacherApplicationStatus;
  rejectReason: string | null;
  reviewedAt: string | null;
  reviewable: boolean;
  reviewer: { id: string; fullName: string } | null;
  credentialFiles: Record<string, unknown>[];
  teacher: { id: string; email: string; status: UserStatus; emailVerifiedAt: string | null };
  otherApplications: { id: string; status: TeacherApplicationStatus }[];
}

interface TeacherFixture {
  id: string;
  email: string;
  applicationId: string;
}

describe('Admin duyệt / từ chối hồ sơ giáo viên (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: StorageService;
  let admin: { id: string; token: string };
  const mails: MailMessage[] = [];
  const storedKeys: string[] = [];
  // Tên riêng của lần chạy: lọc danh sách theo tên để không lẫn dữ liệu của file test khác
  const tag = randomUUID().slice(0, 8);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({
        send: () => Promise.resolve(),
        sendInBackground: (message: MailMessage) => mails.push(message),
      })
      // Route đăng nhập, đăng ký giới hạn số lần mỗi IP: test gọi nhiều hơn
      .overrideProvider(UserThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);

    const created = await createAdmin(prisma);
    admin = { id: created.id, token: await login(app, created.email) };
  });

  afterAll(async () => {
    await Promise.all(storedKeys.map((key) => storage.delete(key)));
    await app.close();
  });

  const adminApi = () => api(app, admin.token);

  /** Giáo viên tự đăng ký chưa được duyệt, hồ sơ đang chờ (mặc định đã xác minh email, có 1 PDF) */
  async function createApplicant(
    options: {
      name?: string;
      status?: UserStatus;
      withFile?: boolean;
      submittedAt?: Date;
    } = {},
  ): Promise<TeacherFixture> {
    const { id: roleId } = await prisma.role.findUniqueOrThrow({
      where: { code: RoleCode.TEACHER },
    });
    const files: CredentialFile[] = [];
    if (options.withFile ?? true) {
      const key = `teacher-credentials/${randomUUID()}.pdf`;
      await storage.save(key, PDF, { contentType: 'application/pdf' });
      storedKeys.push(key);
      files.push({ key, name: 'Chứng chỉ.pdf', contentType: 'application/pdf', size: PDF.length });
    }
    const status = options.status ?? UserStatus.PENDING_APPROVAL;
    const profile = { organization: 'Trung tâm ABC', specialization: 'TOEIC LR' };

    const user = await prisma.user.create({
      data: {
        roleId,
        email: `gv-duyet-${randomUUID().slice(0, 8)}@example.com`,
        passwordHash: await hashPassword(PASSWORD),
        fullName: options.name ?? `GV Duyệt ${tag}`,
        status,
        emailVerifiedAt: status === UserStatus.PENDING_VERIFICATION ? null : new Date(),
        termsAcceptedAt: new Date(),
        teacher: { create: { ...profile, isApproved: false } },
      },
      select: { id: true, email: true },
    });
    const application = await prisma.teacherApplication.create({
      data: {
        teacherId: user.id,
        ...profile,
        credentialFiles: files,
        ...(options.submittedAt && { submittedAt: options.submittedAt }),
      },
      select: { id: true },
    });
    return { ...user, applicationId: application.id };
  }

  const approve = (id: string) => adminApi().post(`/admin/teacher-applications/${id}/approve`);
  const reject = (id: string, reason?: unknown) =>
    adminApi().post(
      `/admin/teacher-applications/${id}/reject`,
      reason === undefined ? {} : { reason },
    );
  const detail = async (id: string) =>
    data<Detail>(await adminApi().get(`/admin/teacher-applications/${id}`));

  function loginTeacher(email: string) {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD });
  }

  async function latestAudit(entityId: string) {
    return prisma.auditLog.findFirst({
      where: { entity: 'teacher_application', entityId },
      orderBy: { createdAt: 'desc' },
    });
  }

  describe('Hàng chờ và danh sách đã xét', () => {
    it('Chờ duyệt: chỉ hồ sơ đang chờ của giáo viên đã xác minh email, cũ nhất trước', async () => {
      const name = `GV Hàng chờ ${tag}`;
      const newer = await createApplicant({ name, submittedAt: new Date('2026-12-02T00:00:00Z') });
      const older = await createApplicant({ name, submittedAt: new Date('2026-12-01T00:00:00Z') });
      await createApplicant({ name, status: UserStatus.PENDING_VERIFICATION });
      const approved = await createApplicant({ name });
      expect((await approve(approved.applicationId)).status).toBe(200);

      const res = await adminApi().get(
        `/admin/teacher-applications?queue=PENDING&q=${encodeURIComponent(name)}`,
      );
      expect(res.status).toBe(200);
      const items = data<ListItem[]>(res);
      expect(items.map((item) => item.id)).toEqual([older.applicationId, newer.applicationId]);
      expect(items[0]).toMatchObject({
        status: TeacherApplicationStatus.PENDING,
        fileCount: 1,
        teacher: { id: older.id, email: older.email, status: UserStatus.PENDING_APPROVAL },
      });
      expect((res.body as { meta: { total: number } }).meta.total).toBe(2);
    });

    it('Đã xét: có hồ sơ đã duyệt và bị từ chối, mới xét nhất trước; tìm theo email', async () => {
      const name = `GV Đã xét ${tag}`;
      const first = await createApplicant({ name });
      const second = await createApplicant({ name });
      await createApplicant({ name });
      expect((await approve(first.applicationId)).status).toBe(200);
      expect((await reject(second.applicationId, 'Minh chứng chưa rõ ràng')).status).toBe(200);

      const res = await adminApi().get(
        `/admin/teacher-applications?queue=REVIEWED&q=${encodeURIComponent(name)}`,
      );
      const items = data<ListItem[]>(res);
      expect(items.map((item) => [item.id, item.status])).toEqual([
        [second.applicationId, TeacherApplicationStatus.REJECTED],
        [first.applicationId, TeacherApplicationStatus.APPROVED],
      ]);

      const byEmail = await adminApi().get(
        `/admin/teacher-applications?queue=REVIEWED&q=${first.email.toUpperCase()}`,
      );
      expect(data<ListItem[]>(byEmail).map((item) => item.id)).toEqual([first.applicationId]);
    });

    it('queue không hợp lệ → 400', async () => {
      const res = await adminApi().get('/admin/teacher-applications?queue=ALL');
      expect(res.status).toBe(400);
      expect(errorOf(res).code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Chi tiết hồ sơ', () => {
    it('đủ thông tin, tệp có URL ký (không lộ key), mở được tệp; sửa chữ ký thì không mở được', async () => {
      const applicant = await createApplicant();
      const view = await detail(applicant.applicationId);

      expect(view).toMatchObject({
        id: applicant.applicationId,
        status: TeacherApplicationStatus.PENDING,
        reviewable: true,
        reviewer: null,
        rejectReason: null,
        teacher: { id: applicant.id, email: applicant.email },
        otherApplications: [],
      });
      expect(view.credentialFiles).toHaveLength(1);
      expect(view.credentialFiles[0]).not.toHaveProperty('key');

      const url = view.credentialFiles[0].url as string;
      const file = await request(app.getHttpServer()).get(url);
      expect(file.status).toBe(200);
      expect(file.headers['content-type']).toBe('application/pdf');

      const tampered = await request(app.getHttpServer()).get(url.replace(/sig=.{4}/, 'sig=AAAA'));
      expect(tampered.status).toBe(403);
      expect(errorOf(tampered).code).toBe('MEDIA_LINK_INVALID');
    });

    it('giáo viên chưa xác minh email: xem được nhưng chưa duyệt được (409)', async () => {
      const applicant = await createApplicant({ status: UserStatus.PENDING_VERIFICATION });
      expect((await detail(applicant.applicationId)).reviewable).toBe(false);

      const res = await approve(applicant.applicationId);
      expect(res.status).toBe(409);
      expect(errorOf(res).code).toBe('TEACHER_APPLICATION_EMAIL_UNVERIFIED');
    });

    it('id không tồn tại hoặc sai định dạng → 404', async () => {
      for (const id of [randomUUID(), 'abc']) {
        const res = await adminApi().get(`/admin/teacher-applications/${id}`);
        expect(res.status).toBe(404);
        expect(errorOf(res).code).toBe('TEACHER_APPLICATION_NOT_FOUND');
      }
      const res = await approve(randomUUID());
      expect(errorOf(res).code).toBe('TEACHER_APPLICATION_NOT_FOUND');
    });
  });

  describe('Duyệt', () => {
    it('hồ sơ APPROVED, tài khoản ACTIVE, gửi email, ghi audit; phiên hạn chế gia hạn thành đầy đủ', async () => {
      const applicant = await createApplicant();
      const pendingLogin = await loginTeacher(applicant.email);
      const cookies = pendingLogin.get('Set-Cookie') ?? [];
      expect(data<{ user: { pendingApproval: boolean } }>(pendingLogin).user.pendingApproval).toBe(
        true,
      );

      const res = await approve(applicant.applicationId);
      expect(res.status).toBe(200);
      expect(data<Detail>(res)).toMatchObject({
        status: TeacherApplicationStatus.APPROVED,
        reviewable: false,
        reviewer: { id: admin.id },
        teacher: { status: UserStatus.ACTIVE },
      });
      expect(data<Detail>(res).reviewedAt).not.toBeNull();

      const teacher = await prisma.teacher.findUniqueOrThrow({ where: { userId: applicant.id } });
      expect(teacher.isApproved).toBe(true);

      const mail = mails.findLast((item) => item.to === applicant.email);
      expect(mail?.subject).toContain('đã được duyệt');

      const audit = await latestAudit(applicant.applicationId);
      expect(audit).toMatchObject({
        action: 'teacher_application.approve',
        actorId: admin.id,
        before: { applicationStatus: 'PENDING', accountStatus: UserStatus.PENDING_APPROVAL },
        after: { applicationStatus: 'APPROVED', accountStatus: UserStatus.ACTIVE },
        meta: { teacherId: applicant.id },
      });

      // Phiên hạn chế đang mở: gia hạn thì nhận phiên đầy đủ, vào được khu giáo viên
      const refreshed = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookies);
      expect(refreshed.status).toBe(200);
      const session = data<{ accessToken: string; user: { pendingApproval: boolean } }>(refreshed);
      expect(session.user.pendingApproval).toBe(false);
      expect((await api(app, session.accessToken).get('/teacher/questions')).status).toBe(200);

      // Đăng nhập lại: phiên đầy đủ ngay
      const again = await loginTeacher(applicant.email);
      expect(data<{ user: { pendingApproval: boolean } }>(again).user.pendingApproval).toBe(false);
    });

    it('giáo viên đang bị khóa: hồ sơ được duyệt nhưng tài khoản vẫn khóa; mở khóa → ACTIVE', async () => {
      const applicant = await createApplicant({ status: UserStatus.LOCKED });

      const res = await approve(applicant.applicationId);
      expect(res.status).toBe(200);
      expect(data<Detail>(res).teacher.status).toBe(UserStatus.LOCKED);
      expect((await loginTeacher(applicant.email)).status).toBe(403);

      const unlocked = await adminApi().post(`/admin/users/${applicant.id}/unlock`);
      expect(unlocked.status).toBe(200);
      expect(data<{ status: UserStatus }>(unlocked).status).toBe(UserStatus.ACTIVE);
    });
  });

  describe('Từ chối', () => {
    it('lý do thiếu, quá ngắn (kể cả sau khi bỏ khoảng trắng) hoặc quá dài → 400, hồ sơ không đổi', async () => {
      const applicant = await createApplicant();
      for (const reason of [undefined, '', 'Quá ngắn', '    ngắn quá     ', 'x'.repeat(501), 123]) {
        const res = await reject(applicant.applicationId, reason);
        expect(res.status).toBe(400);
        expect(errorOf(res).code).toBe('VALIDATION_ERROR');
      }
      expect((await detail(applicant.applicationId)).status).toBe(TeacherApplicationStatus.PENDING);
    });

    it('lý do đúng 10 và 500 ký tự đều hợp lệ', async () => {
      for (const reason of ['x'.repeat(10), 'y'.repeat(500)]) {
        const applicant = await createApplicant();
        const res = await reject(applicant.applicationId, reason);
        expect(res.status).toBe(200);
        expect(data<Detail>(res).rejectReason).toBe(reason);
      }
    });

    it('hồ sơ REJECTED kèm lý do, tài khoản vẫn chờ duyệt; giáo viên thấy lý do, nhận email; ghi audit', async () => {
      const applicant = await createApplicant();
      const reason = 'Minh chứng chưa rõ ràng, vui lòng gửi bản scan chứng chỉ còn hạn.';

      const res = await reject(applicant.applicationId, `  ${reason}  `);
      expect(res.status).toBe(200);
      expect(data<Detail>(res)).toMatchObject({
        status: TeacherApplicationStatus.REJECTED,
        rejectReason: reason,
        reviewer: { id: admin.id },
        teacher: { status: UserStatus.PENDING_APPROVAL },
      });

      const teacher = await prisma.teacher.findUniqueOrThrow({ where: { userId: applicant.id } });
      expect(teacher.isApproved).toBe(false);

      // Giáo viên vẫn chỉ có phiên hạn chế, trang trạng thái hồ sơ hiện lý do
      const session = data<{ accessToken: string; user: { pendingApproval: boolean } }>(
        await loginTeacher(applicant.email),
      );
      expect(session.user.pendingApproval).toBe(true);
      const mine = data<Detail[]>(await api(app, session.accessToken).get('/teacher/applications'));
      expect(mine[0]).toMatchObject({
        status: TeacherApplicationStatus.REJECTED,
        rejectReason: reason,
      });

      const mail = mails.findLast((item) => item.to === applicant.email);
      expect(mail?.text).toContain(reason);

      const audit = await latestAudit(applicant.applicationId);
      expect(audit).toMatchObject({
        action: 'teacher_application.reject',
        before: { applicationStatus: 'PENDING' },
        after: { applicationStatus: 'REJECTED' },
        meta: { teacherId: applicant.id, reason },
      });
    });
  });

  describe('Chống xét lại', () => {
    it('đã duyệt rồi thì duyệt lại hoặc từ chối đều 409, dữ liệu không đổi', async () => {
      const applicant = await createApplicant();
      expect((await approve(applicant.applicationId)).status).toBe(200);

      for (const res of [
        await approve(applicant.applicationId),
        await reject(applicant.applicationId, 'Đổi ý muốn từ chối hồ sơ này'),
      ]) {
        expect(res.status).toBe(409);
        expect(errorOf(res).code).toBe('TEACHER_APPLICATION_ALREADY_REVIEWED');
      }
      const view = await detail(applicant.applicationId);
      expect(view).toMatchObject({ status: TeacherApplicationStatus.APPROVED, rejectReason: null });
    });

    it('hai thao tác cùng lúc: chỉ một thành công', async () => {
      const applicant = await createApplicant();
      const results = await Promise.all([
        approve(applicant.applicationId),
        reject(applicant.applicationId, 'Từ chối cùng lúc với duyệt'),
      ]);
      expect(results.map((res) => res.status).sort()).toEqual([200, 409]);

      const audits = await prisma.auditLog.count({
        where: { entity: 'teacher_application', entityId: applicant.applicationId },
      });
      expect(audits).toBe(1);
    });
  });

  describe('Phân quyền', () => {
    it('học viên và giáo viên đã duyệt không xem, không duyệt được (403)', async () => {
      const applicant = await createApplicant();
      for (const role of [RoleCode.STUDENT, RoleCode.TEACHER] as const) {
        const user = await createUser(prisma, role);
        const token = await login(app, user.email);
        for (const res of [
          await api(app, token).get('/admin/teacher-applications'),
          await api(app, token).post(
            `/admin/teacher-applications/${applicant.applicationId}/approve`,
          ),
        ]) {
          expect(res.status).toBe(403);
          expect(errorOf(res).code).toBe('FORBIDDEN');
        }
      }
      expect((await detail(applicant.applicationId)).status).toBe(TeacherApplicationStatus.PENDING);
    });
  });

  describe('Thông báo cho admin', () => {
    it('giáo viên mới xác minh email → admin nhận thông báo dẫn tới đúng hồ sơ', async () => {
      const email = `gv-moi-${randomUUID().slice(0, 8)}@example.com`;
      const register = await request(app.getHttpServer())
        .post('/api/v1/auth/register/teacher')
        .field('fullName', `GV Mới ${tag}`)
        .field('email', email)
        .field('password', PASSWORD)
        .field('confirmPassword', PASSWORD)
        .field('acceptTerms', 'true')
        .field('organization', 'Trung tâm XYZ')
        .field('specialization', 'TOEIC SW');
      expect(register.status).toBe(201);

      const token = /token=([A-Za-z0-9_-]{43})/.exec(
        mails.findLast((item) => item.to === email)?.html ?? '',
      )?.[1];
      const verified = await request(app.getHttpServer())
        .post('/api/v1/auth/verify-email')
        .send({ token });
      expect(verified.status).toBe(200);

      const application = await prisma.teacherApplication.findFirstOrThrow({
        where: { teacher: { user: { email } } },
        select: { id: true },
      });
      const notification = await prisma.notification.findFirst({
        where: {
          userId: admin.id,
          type: NotificationType.TEACHER_APPLICATION_SUBMITTED,
          data: { path: ['applicationId'], equals: application.id },
        },
      });
      expect(notification?.message).toContain(`GV Mới ${tag}`);
    });
  });
});

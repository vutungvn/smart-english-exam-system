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
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { StorageService } from '../src/infra/storage/storage.service.js';
import { hashPassword } from '../src/modules/auth/password.js';
import type { CredentialFile } from '../src/modules/teacher-applications/teacher-credentials.js';
import { api, createAdmin, createUser, data, errorOf, login, PASSWORD } from './e2e/helpers.js';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

interface FileView {
  id: string;
  name: string;
  url: string;
}

interface Application {
  id: string;
  status: TeacherApplicationStatus;
  organization: string;
  specialization: string;
  rejectReason: string | null;
  credentialFiles: FileView[];
}

interface Resubmission {
  organization?: string;
  specialization?: string;
  keep?: string[];
  files?: { buffer: Buffer; name: string }[];
}

describe('Giáo viên gửi lại hồ sơ sau khi bị từ chối (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: StorageService;
  let admin: { id: string; token: string };
  const storedKeys: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({ send: () => Promise.resolve(), sendInBackground: () => undefined })
      // Route đăng nhập giới hạn số lần mỗi IP: test đăng nhập nhiều hơn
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
    // Tệp tải lên qua API: lấy key từ các hồ sơ tạo trong test để dọn
    await Promise.all(storedKeys.map((key) => storage.delete(key).catch(() => undefined)));
    await app.close();
  });

  async function savePdf(): Promise<CredentialFile> {
    const key = `teacher-credentials/${randomUUID()}.pdf`;
    await storage.save(key, PDF, { contentType: 'application/pdf' });
    storedKeys.push(key);
    return {
      key,
      name: `Minh chứng ${storedKeys.length}.pdf`,
      contentType: 'application/pdf',
      size: PDF.length,
    };
  }

  /** Giáo viên đã xác minh email, chưa được duyệt, hồ sơ gần nhất bị từ chối kèm 2 tệp PDF */
  async function createRejectedTeacher(): Promise<{ id: string; email: string; token: string }> {
    const { id: roleId } = await prisma.role.findUniqueOrThrow({
      where: { code: RoleCode.TEACHER },
    });
    const files = [await savePdf(), await savePdf()];
    const profile = { organization: 'Trung tâm ABC', specialization: 'TOEIC LR' };
    const user = await prisma.user.create({
      data: {
        roleId,
        email: `gv-gui-lai-${randomUUID().slice(0, 8)}@example.com`,
        passwordHash: await hashPassword(PASSWORD),
        fullName: 'GV Gửi Lại',
        status: UserStatus.PENDING_APPROVAL,
        emailVerifiedAt: new Date(),
        termsAcceptedAt: new Date(),
        teacher: {
          create: {
            ...profile,
            isApproved: false,
            applications: {
              create: {
                ...profile,
                credentialFiles: files,
                status: TeacherApplicationStatus.REJECTED,
                rejectReason: 'Minh chứng chưa rõ ràng',
                reviewedAt: new Date(),
              },
            },
          },
        },
      },
      select: { id: true, email: true },
    });
    return { ...user, token: await login(app, user.email) };
  }

  function resubmit(token: string, body: Resubmission = {}) {
    let req = request(app.getHttpServer())
      .post('/api/v1/teacher/applications')
      .set('Authorization', `Bearer ${token}`)
      .field('organization', body.organization ?? 'Trung tâm ABC')
      .field('specialization', body.specialization ?? 'TOEIC LR');
    for (const id of body.keep ?? []) req = req.field('keepFileIds', id);
    for (const file of body.files ?? []) req = req.attach('credentials', file.buffer, file.name);
    return req;
  }

  async function myApplications(token: string): Promise<Application[]> {
    return data<Application[]>(await api(app, token).get('/teacher/applications'));
  }

  /** Ghi nhớ key tệp mới tải lên để dọn sau khi test xong */
  async function trackStoredFiles(teacherId: string): Promise<void> {
    const rows = await prisma.teacherApplication.findMany({
      where: { teacherId },
      select: { credentialFiles: true },
    });
    for (const row of rows) {
      for (const { key } of row.credentialFiles as CredentialFile[]) {
        if (!storedKeys.includes(key)) storedKeys.push(key);
      }
    }
  }

  describe('Gửi lại thành công', () => {
    it('giữ 1 tệp cũ + thêm 1 tệp mới: lần mới chờ duyệt, lần bị từ chối giữ nguyên, báo admin', async () => {
      const teacher = await createRejectedTeacher();
      const [rejected] = await myApplications(teacher.token);
      const keptFile = rejected.credentialFiles[0];

      const res = await resubmit(teacher.token, {
        specialization: 'TOEIC Speaking & Writing',
        keep: [keptFile.id],
        files: [{ buffer: PDF, name: 'Chứng chỉ mới.pdf' }],
      });
      expect(res.status).toBe(201);
      await trackStoredFiles(teacher.id);

      const [current, previous] = data<Application[]>(res);
      expect(current).toMatchObject({
        status: TeacherApplicationStatus.PENDING,
        specialization: 'TOEIC Speaking & Writing',
        rejectReason: null,
      });
      expect(current.credentialFiles.map((file) => file.name)).toEqual([
        keptFile.name,
        'Chứng chỉ mới.pdf',
      ]);
      expect(current.credentialFiles[0].id).toBe(keptFile.id);
      expect(previous).toMatchObject({
        id: rejected.id,
        status: TeacherApplicationStatus.REJECTED,
        rejectReason: 'Minh chứng chưa rõ ràng',
      });
      expect(previous.credentialFiles).toHaveLength(2);

      // Tệp giữ lại mở được ở cả lần mới và lần cũ; tệp mới mở được
      for (const url of [
        current.credentialFiles[0].url,
        current.credentialFiles[1].url,
        previous.credentialFiles[0].url,
        previous.credentialFiles[1].url,
      ]) {
        expect((await request(app.getHttpServer()).get(url)).status).toBe(200);
      }

      // Hồ sơ giáo viên chỉ đổi theo lần được duyệt, chưa đổi lúc gửi lại
      const profile = await prisma.teacher.findUniqueOrThrow({ where: { userId: teacher.id } });
      expect(profile.specialization).toBe('TOEIC LR');

      const notification = await prisma.notification.findFirst({
        where: {
          userId: admin.id,
          type: NotificationType.TEACHER_APPLICATION_SUBMITTED,
          data: { path: ['applicationId'], equals: current.id },
        },
      });
      expect(notification?.message).toContain('gửi lại');

      // Hồ sơ mới vào hàng chờ của admin
      const queue = await api(app, admin.token).get(
        `/admin/teacher-applications?queue=PENDING&q=${teacher.email}`,
      );
      expect(data<{ id: string }[]>(queue).map((item) => item.id)).toEqual([current.id]);
    });

    it('bỏ hết tệp cũ, không thêm tệp nào → lần mới không có minh chứng', async () => {
      const teacher = await createRejectedTeacher();
      const res = await resubmit(teacher.token);
      expect(res.status).toBe(201);
      expect(data<Application[]>(res)[0].credentialFiles).toEqual([]);
    });
  });

  describe('Nội dung không hợp lệ (không tạo lần gửi mới)', () => {
    it('giữ 2 tệp cũ + thêm 2 tệp mới (4 tệp) → 400 ở trường credentials', async () => {
      const teacher = await createRejectedTeacher();
      const [rejected] = await myApplications(teacher.token);

      const res = await resubmit(teacher.token, {
        keep: rejected.credentialFiles.map((file) => file.id),
        files: [
          { buffer: PDF, name: 'a.pdf' },
          { buffer: PDF, name: 'b.pdf' },
        ],
      });
      expect(res.status).toBe(400);
      expect(errorOf(res)).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field: 'credentials' }],
      });
      expect(await myApplications(teacher.token)).toHaveLength(1);
    });

    it('giữ tệp không thuộc lần gửi trước của mình → 400 ở trường keepFileIds', async () => {
      const teacher = await createRejectedTeacher();
      const other = await createRejectedTeacher();
      const [otherRejected] = await myApplications(other.token);

      for (const id of [randomUUID(), otherRejected.credentialFiles[0].id]) {
        const res = await resubmit(teacher.token, { keep: [id] });
        expect(res.status).toBe(400);
        expect(errorOf(res)).toMatchObject({
          code: 'VALIDATION_ERROR',
          details: [{ field: 'keepFileIds' }],
        });
      }
      const invalid = await resubmit(teacher.token, { keep: ['khong-phai-uuid'] });
      expect(invalid.status).toBe(400);
      expect(await myApplications(teacher.token)).toHaveLength(1);
    });

    it('tệp sai định dạng (đổi đuôi) hoặc đơn vị quá ngắn → 400', async () => {
      const teacher = await createRejectedTeacher();

      const fake = await resubmit(teacher.token, {
        files: [{ buffer: Buffer.from('khong phai pdf'), name: 'gia.pdf' }],
      });
      expect(fake.status).toBe(400);
      expect(errorOf(fake).details).toEqual([expect.objectContaining({ field: 'credentials' })]);

      const short = await resubmit(teacher.token, { organization: 'A' });
      expect(short.status).toBe(400);
      expect(errorOf(short).details).toEqual([expect.objectContaining({ field: 'organization' })]);
      expect(await myApplications(teacher.token)).toHaveLength(1);
    });
  });

  describe('Không được gửi lại', () => {
    it('đang có hồ sơ chờ duyệt → 409 TEACHER_APPLICATION_PENDING_EXISTS', async () => {
      const teacher = await createRejectedTeacher();
      expect((await resubmit(teacher.token)).status).toBe(201);

      const again = await resubmit(teacher.token);
      expect(again.status).toBe(409);
      expect(errorOf(again).code).toBe('TEACHER_APPLICATION_PENDING_EXISTS');
      expect(await myApplications(teacher.token)).toHaveLength(2);
    });

    it('hai yêu cầu cùng lúc → chỉ một thành công', async () => {
      const teacher = await createRejectedTeacher();
      const results = await Promise.all([
        resubmit(teacher.token, { files: [{ buffer: PDF, name: 'x.pdf' }] }),
        resubmit(teacher.token, { files: [{ buffer: PDF, name: 'y.pdf' }] }),
      ]);
      await trackStoredFiles(teacher.id);
      expect(results.map((res) => res.status).sort()).toEqual([201, 409]);

      const pending = await prisma.teacherApplication.count({
        where: { teacherId: teacher.id, status: TeacherApplicationStatus.PENDING },
      });
      expect(pending).toBe(1);
    });

    it('giáo viên đã duyệt → 409 TEACHER_APPLICATION_NOT_RESUBMITTABLE; học viên → 403', async () => {
      const approved = await createUser(prisma, RoleCode.TEACHER);
      await prisma.teacherApplication.create({
        data: {
          teacherId: approved.id,
          organization: 'E2E',
          specialization: 'TOEIC',
          status: TeacherApplicationStatus.APPROVED,
          reviewedAt: new Date(),
        },
      });
      const res = await resubmit(await login(app, approved.email));
      expect(res.status).toBe(409);
      expect(errorOf(res).code).toBe('TEACHER_APPLICATION_NOT_RESUBMITTABLE');

      const student = await createUser(prisma, RoleCode.STUDENT);
      const forbidden = await resubmit(await login(app, student.email));
      expect(forbidden.status).toBe(403);
      expect(errorOf(forbidden).code).toBe('FORBIDDEN');
    });
  });

  it('vòng đời: từ chối → gửi lại → từ chối → gửi lại → duyệt', async () => {
    const teacher = await createRejectedTeacher();
    const adminApi = api(app, admin.token);

    const second = data<Application[]>(
      await resubmit(teacher.token, { organization: 'Trường B' }),
    )[0];
    const rejected = await adminApi.post(`/admin/teacher-applications/${second.id}/reject`, {
      reason: 'Đơn vị công tác chưa đúng, vui lòng kiểm tra lại',
    });
    expect(rejected.status).toBe(200);

    // Trang duyệt của admin thấy lần gửi đầu trong "các lần gửi khác"
    const third = data<Application[]>(
      await resubmit(teacher.token, { organization: 'Trường C' }),
    )[0];
    const detail = data<{ otherApplications: { id: string }[] }>(
      await adminApi.get(`/admin/teacher-applications/${third.id}`),
    );
    expect(detail.otherApplications.map((item) => item.id)).toEqual([
      second.id,
      expect.any(String),
    ]);

    expect((await adminApi.post(`/admin/teacher-applications/${third.id}/approve`)).status).toBe(
      200,
    );

    const history = await myApplications(teacher.token);
    expect(history.map((item) => [item.organization, item.status])).toEqual([
      ['Trường C', TeacherApplicationStatus.APPROVED],
      ['Trường B', TeacherApplicationStatus.REJECTED],
      ['Trung tâm ABC', TeacherApplicationStatus.REJECTED],
    ]);
    const profile = await prisma.teacher.findUniqueOrThrow({ where: { userId: teacher.id } });
    expect(profile).toMatchObject({ isApproved: true, organization: 'Trường C' });
  });
});

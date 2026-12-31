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
import { TeacherApplicationStatus, UserStatus } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { StorageService } from '../src/infra/storage/storage.service.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { MediaUrlService } from '../src/modules/media/media-url.service.js';
import type { CredentialFile } from '../src/modules/teacher-applications/teacher-credentials.js';
import { api, createUser, data, errorOf, PASSWORD } from './e2e/helpers.js';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

interface SessionBody {
  accessToken: string;
  user: { pendingApproval: boolean; permissions: string[] };
}

interface Application {
  id: string;
  status: TeacherApplicationStatus;
  organization: string;
  rejectReason: string | null;
  reviewedAt: string | null;
  credentialFiles: { name: string; contentType: string; size: number; url: string }[];
}

describe('Giáo viên chưa duyệt: phiên hạn chế và trang trạng thái hồ sơ (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: StorageService;
  let mediaUrls: MediaUrlService;
  const storedKeys: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // Route đăng nhập giới hạn số lần mỗi IP: test đăng nhập nhiều hơn
      .overrideProvider(UserThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    mediaUrls = app.get(MediaUrlService);
  });

  afterAll(async () => {
    await Promise.all(storedKeys.map((key) => storage.delete(key)));
    await app.close();
  });

  /** Giáo viên tự đăng ký, đã xác minh email, chưa được duyệt; hồ sơ chờ duyệt kèm 1 tệp PDF */
  async function createPendingTeacher(
    options: { status?: UserStatus; withFile?: boolean } = {},
  ): Promise<{ id: string; email: string; file: CredentialFile | null }> {
    const { id: roleId } = await prisma.role.findUniqueOrThrow({
      where: { code: RoleCode.TEACHER },
    });
    let file: CredentialFile | null = null;
    if (options.withFile ?? true) {
      const key = `teacher-credentials/${randomUUID()}.pdf`;
      await storage.save(key, PDF, { contentType: 'application/pdf' });
      storedKeys.push(key);
      file = { key, name: 'Chứng chỉ TOEIC.pdf', contentType: 'application/pdf', size: PDF.length };
    }
    const profile = { organization: 'Trung tâm ABC', specialization: 'TOEIC LR' };
    const status = options.status ?? UserStatus.PENDING_APPROVAL;

    const user = await prisma.user.create({
      data: {
        roleId,
        email: `gv-cho-${randomUUID().slice(0, 8)}@example.com`,
        passwordHash: await hashPassword(PASSWORD),
        fullName: 'Giáo Viên Chờ',
        status,
        emailVerifiedAt: status === UserStatus.PENDING_VERIFICATION ? null : new Date(),
        termsAcceptedAt: new Date(),
        teacher: {
          create: {
            ...profile,
            isApproved: false,
            applications: { create: { ...profile, credentialFiles: file ? [file] : [] } },
          },
        },
      },
      select: { id: true, email: true },
    });
    return { ...user, file };
  }

  function loginRaw(email: string) {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD });
  }

  function refresh(cookies: string[]) {
    return request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', cookies);
  }

  async function loginPending(email: string) {
    const res = await loginRaw(email);
    expect(res.status).toBe(200);
    return { session: data<SessionBody>(res), cookies: res.get('Set-Cookie') ?? [] };
  }

  describe('Đăng nhập', () => {
    it('giáo viên chờ duyệt → phiên hạn chế, không có quyền nào, ghi lịch sử đăng nhập thành công', async () => {
      const teacher = await createPendingTeacher();
      const { session } = await loginPending(teacher.email);

      expect(session.user.pendingApproval).toBe(true);
      expect(session.user.permissions).toEqual([]);

      const history = await prisma.loginHistory.findFirst({
        where: { userId: teacher.id },
        orderBy: { createdAt: 'desc' },
      });
      expect(history?.success).toBe(true);
    });

    it('giáo viên chưa xác minh email vẫn bị chặn như cũ', async () => {
      const teacher = await createPendingTeacher({ status: UserStatus.PENDING_VERIFICATION });
      const res = await loginRaw(teacher.email);
      expect(res.status).toBe(403);
      expect(errorOf(res).code).toBe('AUTH_EMAIL_NOT_VERIFIED');
    });

    it('giáo viên bị khóa vẫn bị chặn như cũ', async () => {
      const teacher = await createPendingTeacher({ status: UserStatus.LOCKED });
      const res = await loginRaw(teacher.email);
      expect(res.status).toBe(403);
      expect(errorOf(res).code).toBe('AUTH_ACCOUNT_LOCKED');
    });

    it('giáo viên đã duyệt, học viên: phiên đầy đủ', async () => {
      for (const role of [RoleCode.TEACHER, RoleCode.STUDENT] as const) {
        const user = await createUser(prisma, role);
        const { session } = await loginPending(user.email);
        expect(session.user.pendingApproval, role).toBe(false);
        expect(session.user.permissions.length, role).toBeGreaterThan(0);
      }
    });
  });

  describe('Chặn quyền ở server', () => {
    it('phiên hạn chế gọi API khác → 403 AUTH_ACCOUNT_PENDING_APPROVAL', async () => {
      const teacher = await createPendingTeacher();
      const { session } = await loginPending(teacher.email);
      const client = api(app, session.accessToken);

      const calls = {
        'GET /teacher/questions': () => client.get('/teacher/questions'),
        'GET /teacher/exams': () => client.get('/teacher/exams'),
        'GET /me': () => client.get('/me'),
        'GET /me/notifications': () => client.get('/me/notifications'),
        'PATCH /me': () => client.patch('/me', { fullName: 'Đổi tên' }),
      };
      for (const [name, call] of Object.entries(calls)) {
        const res = await call();
        expect(res.status, name).toBe(403);
        expect(errorOf(res).code, name).toBe('AUTH_ACCOUNT_PENDING_APPROVAL');
      }
    });

    it('học viên không xem được hồ sơ duyệt giáo viên', async () => {
      const student = await createUser(prisma, RoleCode.STUDENT);
      const { session } = await loginPending(student.email);
      const res = await api(app, session.accessToken).get('/teacher/applications');
      expect(res.status).toBe(403);
      expect(errorOf(res).code).toBe('FORBIDDEN');
    });
  });

  describe('Xem hồ sơ của mình', () => {
    it('hồ sơ chờ duyệt: đủ thông tin, không lộ key trong kho, mở được tệp bằng URL ký', async () => {
      const teacher = await createPendingTeacher();
      const { session } = await loginPending(teacher.email);

      const res = await api(app, session.accessToken).get('/teacher/applications');
      expect(res.status).toBe(200);
      const [current, ...rest] = data<Application[]>(res);
      expect(rest).toHaveLength(0);
      expect(current).toMatchObject({
        status: TeacherApplicationStatus.PENDING,
        organization: 'Trung tâm ABC',
        rejectReason: null,
        reviewedAt: null,
      });
      expect(current.credentialFiles).toHaveLength(1);
      const [file] = current.credentialFiles;
      expect(file).toMatchObject({ name: 'Chứng chỉ TOEIC.pdf', contentType: 'application/pdf' });
      expect(file).not.toHaveProperty('key');

      // Mở tệp như thẻ <a target="_blank">: không có header Bearer
      const opened = await request(app.getHttpServer()).get(file.url);
      expect(opened.status).toBe(200);
      expect(opened.headers['content-type']).toBe('application/pdf');
      expect(opened.headers['cache-control']).toBe('private, no-store');
      expect(Buffer.from(opened.body as Buffer).equals(PDF)).toBe(true);
    });

    it('hồ sơ không kèm tệp → danh sách tệp rỗng', async () => {
      const teacher = await createPendingTeacher({ withFile: false });
      const { session } = await loginPending(teacher.email);
      const res = await api(app, session.accessToken).get('/teacher/applications');
      expect(data<Application[]>(res)[0].credentialFiles).toEqual([]);
    });

    it('có lần gửi bị từ chối trước đó: mới nhất trước, lần cũ kèm lý do', async () => {
      const teacher = await createPendingTeacher({ withFile: false });
      await prisma.teacherApplication.create({
        data: {
          teacherId: teacher.id,
          status: TeacherApplicationStatus.REJECTED,
          organization: 'Trường cũ',
          specialization: 'TOEIC',
          rejectReason: 'Thiếu minh chứng chứng chỉ giảng dạy',
          reviewedAt: new Date(Date.now() - 60_000),
          submittedAt: new Date(Date.now() - 120_000),
        },
      });
      const { session } = await loginPending(teacher.email);

      const list = data<Application[]>(
        await api(app, session.accessToken).get('/teacher/applications'),
      );
      expect(list.map((item) => item.status)).toEqual([
        TeacherApplicationStatus.PENDING,
        TeacherApplicationStatus.REJECTED,
      ]);
      expect(list[1].rejectReason).toBe('Thiếu minh chứng chứng chỉ giảng dạy');
    });

    it('URL tệp bị sửa chữ ký hoặc hết hạn → 403 MEDIA_LINK_INVALID', async () => {
      const teacher = await createPendingTeacher();
      const key = teacher.file!.key;
      const server = app.getHttpServer();

      const valid = mediaUrls.credentialUrl(key)!;
      const tampered = valid.replace(/sig=[^&]+/, 'sig=' + 'A'.repeat(43));
      // Hạn 30–35 phút: URL ký từ 1 giờ trước đã hết hạn
      const expired = mediaUrls.credentialUrl(key, Date.now() - 60 * 60 * 1000)!;

      for (const url of [tampered, expired]) {
        const res = await request(server).get(url);
        expect(res.status, url).toBe(403);
        expect(errorOf(res).code, url).toBe('MEDIA_LINK_INVALID');
      }
    });

    it('URL ký của bài nói không mở được tệp minh chứng', async () => {
      const teacher = await createPendingTeacher();
      const recording = mediaUrls.recordingUrl(
        `recordings/${teacher.file!.key.split('/')[1].replace('.pdf', '.mp3')}`,
      )!;
      const query = recording.split('?')[1];
      const segment = teacher.file!.key.split('/')[1].replace('.', '_');

      const res = await request(app.getHttpServer()).get(
        `/api/v1/media/teacher-credentials/${segment}?${query}`,
      );
      expect(res.status).toBe(403);
    });
  });

  describe('Gia hạn phiên', () => {
    it('còn chờ duyệt → vẫn là phiên hạn chế', async () => {
      const teacher = await createPendingTeacher();
      const { cookies } = await loginPending(teacher.email);

      const res = await refresh(cookies);
      expect(res.status).toBe(200);
      expect(data<SessionBody>(res).user.pendingApproval).toBe(true);
    });

    it('được duyệt rồi → phiên đầy đủ, vào được khu giáo viên mà không đăng nhập lại', async () => {
      const teacher = await createPendingTeacher();
      const { cookies } = await loginPending(teacher.email);

      // Admin duyệt (làm ở GĐ3): hồ sơ APPROVED, giáo viên isApproved, tài khoản ACTIVE
      await prisma.$transaction([
        prisma.teacherApplication.updateMany({
          where: { teacherId: teacher.id, status: TeacherApplicationStatus.PENDING },
          data: { status: TeacherApplicationStatus.APPROVED, reviewedAt: new Date() },
        }),
        prisma.teacher.update({ where: { userId: teacher.id }, data: { isApproved: true } }),
        prisma.user.update({ where: { id: teacher.id }, data: { status: UserStatus.ACTIVE } }),
      ]);

      const res = await refresh(cookies);
      expect(res.status).toBe(200);
      const session = data<SessionBody>(res);
      expect(session.user.pendingApproval).toBe(false);
      expect(session.user.permissions.length).toBeGreaterThan(0);

      const questions = await api(app, session.accessToken).get('/teacher/questions');
      expect(questions.status).toBe(200);
    });

    it('bị khóa khi đang chờ duyệt → mất phiên', async () => {
      const teacher = await createPendingTeacher();
      const { cookies } = await loginPending(teacher.email);
      await prisma.user.update({ where: { id: teacher.id }, data: { status: UserStatus.LOCKED } });

      const res = await refresh(cookies);
      expect(res.status).toBe(401);
      expect(errorOf(res).code).toBe('AUTH_REFRESH_TOKEN_INVALID');
    });
  });
});

import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UserThrottlerGuard } from '../src/common/guards/user-throttler.guard.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { RoleCode } from '../src/common/constants/roles.js';
import { TeacherApplicationStatus, UserStatus } from '../src/generated/prisma/enums.js';
import type { MailMessage } from '../src/infra/mail/mail.types.js';
import { MailService } from '../src/infra/mail/mail.service.js';
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { StorageService } from '../src/infra/storage/storage.service.js';
import type { CredentialFile } from '../src/modules/teacher-applications/teacher-credentials.js';
import { data, errorOf, PASSWORD } from './e2e/helpers.js';

const MB = 1024 * 1024;

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

interface TeacherForm {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  acceptTerms?: string;
  organization?: string;
  specialization?: string;
}

describe('Đăng ký giáo viên (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storage: StorageService;
  let png: Buffer;
  const mails: MailMessage[] = [];
  const storedKeys: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // Bắt thư thay vì gửi qua SMTP, lấy token xác minh trong liên kết
      .overrideProvider(MailService)
      .useValue({
        send: () => Promise.resolve(),
        sendInBackground: (message: MailMessage) => mails.push(message),
      })
      // Route đăng ký chỉ cho 5 lần / 15 phút mỗi IP: test gọi nhiều hơn
      .overrideProvider(UserThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
  });

  afterAll(async () => {
    await Promise.all(storedKeys.map((key) => storage.delete(key)));
    await app.close();
  });

  const uniqueEmail = () => `gv-${randomUUID().slice(0, 8)}@example.com`;

  function form(overrides: TeacherForm = {}): Required<TeacherForm> {
    return {
      fullName: 'Nguyễn Văn Giáo',
      email: uniqueEmail(),
      password: PASSWORD,
      confirmPassword: PASSWORD,
      acceptTerms: 'true',
      organization: 'Trung tâm Anh ngữ ABC',
      specialization: 'TOEIC Listening & Reading',
      ...overrides,
    };
  }

  function registerTeacher(fields: TeacherForm, files: { buffer: Buffer; name: string }[] = []) {
    let req = request(app.getHttpServer()).post('/api/v1/auth/register/teacher');
    for (const [key, value] of Object.entries(fields) as [string, string][]) {
      req = req.field(key, value);
    }
    for (const file of files) req = req.attach('credentials', file.buffer, file.name);
    return req;
  }

  function tokenFor(email: string): string {
    const mail = mails.findLast((item) => item.to === email);
    const token = /token=([A-Za-z0-9_-]{43})/.exec(mail?.html ?? '')?.[1];
    if (!token) throw new Error(`Không có thư xác minh gửi tới ${email}`);
    return token;
  }

  async function findAccount(email: string) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        status: true,
        emailVerifiedAt: true,
        role: { select: { code: true } },
        teacher: {
          select: {
            organization: true,
            specialization: true,
            isApproved: true,
            applications: true,
          },
        },
      },
    });
    for (const application of user?.teacher?.applications ?? []) {
      for (const file of application.credentialFiles as CredentialFile[]) storedKeys.push(file.key);
    }
    return user;
  }

  describe('POST /auth/register/teacher', () => {
    it('không kèm tệp: tạo tài khoản chờ xác minh, hồ sơ giáo viên và hồ sơ chờ duyệt, gửi thư', async () => {
      const fields = form();
      const res = await registerTeacher(fields);

      expect(res.status).toBe(201);
      expect(data<{ status: string }>(res).status).toBe(UserStatus.PENDING_VERIFICATION);

      const user = await findAccount(fields.email);
      expect(user?.role.code).toBe(RoleCode.TEACHER);
      expect(user?.status).toBe(UserStatus.PENDING_VERIFICATION);
      expect(user?.teacher).toMatchObject({
        organization: fields.organization,
        specialization: fields.specialization,
        isApproved: false,
      });
      expect(user?.teacher?.applications).toHaveLength(1);
      expect(user?.teacher?.applications[0]).toMatchObject({
        status: TeacherApplicationStatus.PENDING,
        organization: fields.organization,
        specialization: fields.specialization,
        credentialFiles: [],
        rejectReason: null,
        reviewedAt: null,
      });
      expect(tokenFor(fields.email)).toHaveLength(43);
    });

    it('kèm PDF và PNG: ghi đủ 2 tệp vào hồ sơ, tệp có trong kho', async () => {
      const fields = form();
      const res = await registerTeacher(fields, [
        { buffer: PDF, name: 'Chứng chỉ TOEIC.pdf' },
        { buffer: png, name: 'bang-cap.png' },
      ]);
      expect(res.status).toBe(201);

      const user = await findAccount(fields.email);
      const files = user?.teacher?.applications[0].credentialFiles as CredentialFile[];
      expect(files).toHaveLength(2);
      expect(files[0]).toMatchObject({
        name: 'Chứng chỉ TOEIC.pdf',
        contentType: 'application/pdf',
        size: PDF.length,
      });
      expect(files[0].key).toMatch(/^teacher-credentials\/[0-9a-f-]{36}\.pdf$/);
      expect(files[1]).toMatchObject({ contentType: 'image/png' });
      expect(files[1].key).toMatch(/\.png$/);

      for (const file of files) {
        const stored = await storage.get(file.key);
        expect(stored).not.toBeNull();
        stored?.body.destroy();
      }
    });

    it('chuẩn hóa email (khoảng trắng, chữ hoa) trước khi lưu', async () => {
      const email = uniqueEmail();
      const res = await registerTeacher(form({ email: `  ${email.toUpperCase()} ` }));
      expect(res.status).toBe(201);
      expect(await findAccount(email)).not.toBeNull();
    });

    it('tệp đổi đuôi giả (nội dung không phải PDF/JPG/PNG): 400, không tạo tài khoản', async () => {
      const fields = form();
      const res = await registerTeacher(fields, [
        { buffer: PDF, name: 'that.pdf' },
        { buffer: Buffer.from('day khong phai pdf'), name: 'gia.pdf' },
      ]);

      expect(res.status).toBe(400);
      expect(errorOf(res)).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ field: 'credentials', message: expect.stringContaining('gia.pdf') as string }],
      });
      expect(await findAccount(fields.email)).toBeNull();
    });

    it('tệp quá 5 MB: 413, không tạo tài khoản', async () => {
      const fields = form();
      const big = Buffer.concat([PDF, Buffer.alloc(5 * MB)]);
      const res = await registerTeacher(fields, [{ buffer: big, name: 'lon.pdf' }]);

      expect(res.status).toBe(413);
      expect(await findAccount(fields.email)).toBeNull();
    });

    it('đúng 3 tệp thì nhận, 4 tệp: 400, không tạo tài khoản', async () => {
      const three = form();
      const ok = await registerTeacher(
        three,
        [1, 2, 3].map((i) => ({ buffer: PDF, name: `${i}.pdf` })),
      );
      expect(ok.status).toBe(201);
      await findAccount(three.email); // ghi nhận key để dọn kho

      const four = form();
      const res = await registerTeacher(
        four,
        [1, 2, 3, 4].map((i) => ({ buffer: PDF, name: `${i}.pdf` })),
      );
      expect(res.status).toBe(400);
      expect(await findAccount(four.email)).toBeNull();
    });

    it('thiếu đơn vị, chuyên môn chỉ có khoảng trắng: 400 chỉ rõ từng trường', async () => {
      const fields: TeacherForm = form({ specialization: '   ' });
      delete fields.organization;
      const res = await registerTeacher(fields);

      expect(res.status).toBe(400);
      const details = errorOf(res).details as { field: string }[];
      expect(details.map((item) => item.field).sort()).toEqual(['organization', 'specialization']);
    });

    it('chưa đồng ý điều khoản: 400 ở trường acceptTerms', async () => {
      const res = await registerTeacher(form({ acceptTerms: 'false' }));
      expect(res.status).toBe(400);
      expect(errorOf(res).details).toEqual([
        expect.objectContaining({ field: 'acceptTerms' }) as unknown,
      ]);
    });

    it('email đã dùng (học viên hay giáo viên khác): 409 AUTH_EMAIL_ALREADY_EXISTS', async () => {
      const fields = form();
      expect((await registerTeacher(fields)).status).toBe(201);

      const res = await registerTeacher(form({ email: fields.email }), [
        { buffer: PDF, name: 'a.pdf' },
      ]);
      expect(res.status).toBe(409);
      expect(errorOf(res).code).toBe('AUTH_EMAIL_ALREADY_EXISTS');
    });

    it('hai lượt đăng ký cùng email gửi cùng lúc: chỉ một lượt thành công', async () => {
      const email = uniqueEmail();
      const results = await Promise.all([
        registerTeacher(form({ email })),
        registerTeacher(form({ email })),
      ]);
      expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    });

    it('DB chặn giáo viên có hai hồ sơ đang chờ duyệt', async () => {
      const fields = form();
      await registerTeacher(fields);
      const user = await prisma.user.findUniqueOrThrow({
        where: { email: fields.email },
        select: { id: true },
      });

      await expect(
        prisma.teacherApplication.create({
          data: { teacherId: user.id, organization: 'X', specialization: 'Y' },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });
  });

  describe('Xác minh email', () => {
    const verify = (token: string) =>
      request(app.getHttpServer()).post('/api/v1/auth/verify-email').send({ token });

    it('giáo viên → PENDING_APPROVAL, đăng nhập nhận phiên hạn chế', async () => {
      const fields = form();
      await registerTeacher(fields);

      const res = await verify(tokenFor(fields.email));
      expect(res.status).toBe(200);
      expect(data<{ status: string }>(res).status).toBe(UserStatus.PENDING_APPROVAL);

      const user = await findAccount(fields.email);
      expect(user?.status).toBe(UserStatus.PENDING_APPROVAL);
      expect(user?.emailVerifiedAt).not.toBeNull();

      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: fields.email, password: PASSWORD });
      expect(login.status).toBe(200);
      expect(data<{ user: { pendingApproval: boolean } }>(login).user.pendingApproval).toBe(true);
    });

    it('học viên → ACTIVE như cũ', async () => {
      const email = uniqueEmail();
      const res = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
        fullName: 'Học Viên',
        email,
        password: PASSWORD,
        confirmPassword: PASSWORD,
        acceptTerms: true,
      });
      expect(res.status).toBe(201);

      const verified = await verify(tokenFor(email));
      expect(data<{ status: string }>(verified).status).toBe(UserStatus.ACTIVE);
    });

    it('bấm lại liên kết lần hai: AUTH_TOKEN_INVALID, trạng thái không đổi', async () => {
      const fields = form();
      await registerTeacher(fields);
      const token = tokenFor(fields.email);

      expect((await verify(token)).status).toBe(200);
      const again = await verify(token);
      expect(again.status).toBe(400);
      expect(errorOf(again).code).toBe('AUTH_TOKEN_INVALID');
      expect((await findAccount(fields.email))?.status).toBe(UserStatus.PENDING_APPROVAL);
    });

    it('tài khoản bị khóa trước khi xác minh: không đổi trạng thái', async () => {
      const fields = form();
      await registerTeacher(fields);
      await prisma.user.update({
        where: { email: fields.email },
        data: { status: UserStatus.LOCKED },
      });

      const res = await verify(tokenFor(fields.email));
      expect(data<{ status: string }>(res).status).toBe(UserStatus.LOCKED);
      const user = await findAccount(fields.email);
      expect(user?.status).toBe(UserStatus.LOCKED);
      expect(user?.emailVerifiedAt).toBeNull();
    });

    it('gửi lại thư xác minh dùng được cho giáo viên', async () => {
      const fields = form();
      await registerTeacher(fields);
      const before = mails.filter((mail) => mail.to === fields.email).length;

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/resend-verification')
        .send({ email: fields.email });
      expect(res.status).toBe(200);
      expect(mails.filter((mail) => mail.to === fields.email)).toHaveLength(before + 1);
    });
  });
});

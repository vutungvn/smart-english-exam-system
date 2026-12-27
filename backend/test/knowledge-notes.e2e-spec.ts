import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedKnowledgeNotes } from '../prisma/seed/knowledge.seed.js';
import { RoleCode } from '../src/common/constants/roles.js';
import { AppException } from '../src/common/errors/app.exception.js';
import { ErrorCode } from '../src/common/errors/error-codes.js';
import { AttemptMode, AttemptStatus } from '../src/generated/prisma/enums.js';
import { AiGateway } from '../src/infra/ai/ai-gateway.service.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { KnowledgeIndexService } from '../src/modules/knowledge/knowledge-index.service.js';
import { KnowledgeSearchService } from '../src/modules/knowledge/knowledge-search.service.js';
import type {
  KnowledgeNoteDetail,
  KnowledgeNoteItem,
  KnowledgeSearchResult,
  KnowledgeStats,
} from '../src/modules/knowledge/knowledge-notes.types.js';
import {
  api,
  createAdmin,
  createExam,
  createSpeakingExam,
  createTestApp,
  createUser,
  data,
  errorOf,
  login,
} from './e2e/helpers.js';

const NOTES = '/admin/knowledge/notes';

describe('Ghi chú và tìm kiếm trong kho kiến thức (e2e, SPRINT-64)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let index: KnowledgeIndexService;
  let search: KnowledgeSearchService;
  let ai: AiGateway;
  let adminId: string;
  let teacherId: string;
  let admin: ReturnType<typeof api>;
  let teacher: ReturnType<typeof api>;
  let student: ReturnType<typeof api>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    index = app.get(KnowledgeIndexService);
    search = app.get(KnowledgeSearchService);
    ai = app.get(AiGateway);
    const adminUser = await createAdmin(prisma);
    adminId = adminUser.id;
    admin = api(app, await login(app, adminUser.email));
    const teacherUser = await createUser(prisma, RoleCode.TEACHER);
    teacherId = teacherUser.id;
    teacher = api(app, await login(app, teacherUser.email));
    student = api(app, await login(app, (await createUser(prisma, RoleCode.STUDENT)).email));
  });

  beforeEach(async () => {
    await prisma.knowledgeNote.deleteMany();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.knowledgeNote.deleteMany();
    await prisma.knowledgeNoteSeed.deleteMany();
    await app.close();
  });

  const body = (overrides: object = {}) => ({
    title: `Ghi chú ${randomUUID()}`,
    category: 'GRAMMAR',
    skill: 'READING',
    part: 5,
    content: 'Sau despite là cụm danh từ, sau although là mệnh đề.',
    ...overrides,
  });
  const create = async (overrides: object = {}) => {
    const res = await admin.post(NOTES, body(overrides));
    expect(res.status).toBe(201);
    return data<KnowledgeNoteDetail>(res);
  };
  const get = async (id: string) => data<KnowledgeNoteDetail>(await admin.get(`${NOTES}/${id}`));
  const chunksOf = (noteId: string) =>
    prisma.knowledgeChunk.findMany({ where: { noteId }, orderBy: { sourceKey: 'asc' } });
  const trySearch = async (question: string) => {
    const res = await admin.post('/admin/knowledge/search', { question });
    expect(res.status).toBe(200);
    return data<KnowledgeSearchResult>(res).hits;
  };

  describe('Quản lý', () => {
    it('học viên, giáo viên → 403; khách → 401', async () => {
      const { id } = await create();
      for (const [client, status] of [
        [student, 403],
        [teacher, 403],
        [api(app), 401],
      ] as const) {
        const responses = await Promise.all([
          client.get(NOTES),
          client.get('/admin/knowledge/stats'),
          client.get(`${NOTES}/${id}`),
          client.post(NOTES, body()),
          client.patch(`${NOTES}/${id}`, {}),
          client.post(`${NOTES}/${id}/retry`),
          client.post('/admin/knowledge/search', { question: 'despite' }),
          client.delete(`${NOTES}/${id}`),
        ]);
        expect(responses.map((res) => res.status)).toEqual(responses.map(() => status));
      }
    });

    it('thêm, sửa, xóa đều ghi nhật ký', async () => {
      const note = await create();
      await admin.patch(`${NOTES}/${note.id}`, {
        content: 'Nội dung mới.',
        updatedAt: note.updatedAt,
      });
      expect((await admin.delete(`${NOTES}/${note.id}`)).status).toBe(200);
      expect(errorOf(await admin.get(`${NOTES}/${note.id}`)).code).toBe('KNOWLEDGE_NOTE_NOT_FOUND');
      const logs = await prisma.auditLog.findMany({
        where: { actorId: adminId, entityId: note.id },
        orderBy: { createdAt: 'asc' },
      });
      expect(logs.map((log) => log.action)).toEqual([
        'knowledge_note.create',
        'knowledge_note.update',
        'knowledge_note.delete',
      ]);
    });

    it('dữ liệu sai bị báo đúng ô nhập', async () => {
      const { title } = await create({ title: 'Mạo từ A' });
      for (const [overrides, field] of [
        [{ title: title.toUpperCase() }, 'title'],
        [{ title: ' ' }, 'title'],
        [{ part: 1 }, 'part'],
        [{ skill: null }, 'part'],
        [{ content: '  ' }, 'content'],
        [{ content: 'a'.repeat(5001) }, 'content'],
        [{ category: 'KHAC' }, 'category'],
        [{ isActive: null }, 'isActive'],
      ] as const) {
        const error = errorOf(await admin.post(NOTES, body(overrides)));
        expect(error).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ field }] });
      }
    });

    it('đổi kỹ năng mà Part cũ không còn hợp thì báo lỗi; bỏ cả hai thì được', async () => {
      const note = await create();
      const url = `${NOTES}/${note.id}`;
      const { updatedAt } = note;
      expect(errorOf(await admin.patch(url, { skill: 'LISTENING', updatedAt })).details).toEqual([
        expect.objectContaining({ field: 'part' }),
      ]);
      const res = await admin.patch(url, { skill: null, part: null, updatedAt });
      expect(data<KnowledgeNoteDetail>(res)).toMatchObject({ skill: null, part: null });
    });

    it('hai admin sửa cùng lúc: người lưu sau nhận 409, không ghi đè', async () => {
      const note = await create();
      const url = `${NOTES}/${note.id}`;
      const [first, second] = await Promise.all(
        ['Bản một.', 'Bản hai.'].map((content) =>
          admin.patch(url, { content, updatedAt: note.updatedAt }),
        ),
      );
      expect([first.status, second.status].sort()).toEqual([200, 409]);
      const winner = first.status === 200 ? 'Bản một.' : 'Bản hai.';
      expect((await get(note.id)).content).toBe(winner);
    });

    it('tạo vector chạy nền không làm admin đang mở form bị báo xung đột', async () => {
      const note = await create();
      await index.sync();
      const res = await admin.patch(`${NOTES}/${note.id}`, {
        content: 'Sửa sau khi đã sẵn sàng.',
        updatedAt: note.updatedAt,
      });
      expect(res.status).toBe(200);
    });

    it('lọc theo nhóm, kỹ năng, trạng thái, tìm theo tiêu đề; số liệu khớp', async () => {
      await create({ title: 'Mệnh đề quan hệ' });
      await index.sync();
      await create({ title: 'Từ dễ nhầm', category: 'VOCABULARY', skill: null, part: null });
      await create({ title: 'Đang tắt', isActive: false });
      const titles = async (query: string) =>
        data<KnowledgeNoteItem[]>(await admin.get(`${NOTES}?${query}`)).map((note) => note.title);
      expect(await titles('category=VOCABULARY')).toEqual(['Từ dễ nhầm']);
      expect(await titles('skill=READING&status=READY')).toEqual(['Mệnh đề quan hệ']);
      expect(await titles('status=PROCESSING')).toEqual(['Từ dễ nhầm']);
      expect(await titles('status=DISABLED')).toEqual(['Đang tắt']);
      expect(await titles(`q=${encodeURIComponent('MỆNH ĐỀ')}`)).toEqual(['Mệnh đề quan hệ']);
      expect(data<KnowledgeStats>(await admin.get('/admin/knowledge/stats'))).toMatchObject({
        notes: 3,
        ready: 1,
        processing: 1,
        failed: 0,
        disabled: 1,
      });
    });

    it('nạp ghi chú soạn sẵn nhiều lần: không trùng, không ghi đè bài sửa, không khôi phục bài xóa', async () => {
      await prisma.knowledgeNoteSeed.deleteMany();
      // Admin đã tự viết bài cùng tiêu đề với một bài soạn sẵn
      const own = await create({
        title: 'MẠO TỪ, danh từ đếm được và lượng từ',
        content: 'Tự viết.',
      });
      await seedKnowledgeNotes(prisma);
      expect(await prisma.knowledgeNote.count()).toBe(36);
      expect((await get(own.id)).content).toBe('Tự viết.');

      const seedOf = (code: string) =>
        prisma.knowledgeNoteSeed.findUniqueOrThrow({ where: { code }, include: { note: true } });
      const edited = (await seedOf('G01')).note as { id: string; updatedAt: Date };
      const deleted = (await seedOf('G02')).noteId as string;
      await admin.patch(`${NOTES}/${edited.id}`, {
        content: 'Admin đã sửa.',
        updatedAt: edited.updatedAt.toISOString(),
      });
      await admin.delete(`${NOTES}/${deleted}`);
      await seedKnowledgeNotes(prisma);
      expect(await prisma.knowledgeNote.count()).toBe(35);
      expect((await get(edited.id)).content).toBe('Admin đã sửa.');
    });
  });

  describe('Xử lý nền', () => {
    it('thêm xong đang xử lý, chạy xong thì sẵn sàng và tìm thấy', async () => {
      const note = await create();
      expect(note.status).toBe('PROCESSING');
      expect(await trySearch('despite cụm danh từ')).toEqual([]);
      await index.sync();
      expect((await get(note.id)).status).toBe('READY');
      const [hit] = await trySearch('despite cụm danh từ');
      expect(hit).toMatchObject({ noteId: note.id, relevant: true });
      expect(hit.similarity).toBeGreaterThan(0.1);
    });

    it('sửa nội dung thì bản cũ mất ngay; chỉ đổi nhóm thì không phải xử lý lại', async () => {
      const note = await create();
      await index.sync();
      const url = `${NOTES}/${note.id}`;
      const moved = data<KnowledgeNoteDetail>(
        await admin.patch(url, { category: 'STRATEGY', updatedAt: note.updatedAt }),
      );
      expect(moved.status).toBe('READY');
      expect(await chunksOf(note.id)).toHaveLength(1);

      const edited = data<KnowledgeNoteDetail>(
        await admin.patch(url, { content: 'Nội dung mới.', updatedAt: moved.updatedAt }),
      );
      expect(edited.status).toBe('PROCESSING');
      expect(await chunksOf(note.id)).toEqual([]);
      await index.sync();
      expect((await chunksOf(note.id)).map((chunk) => chunk.content)).toEqual(['Nội dung mới.']);
    });

    it('tắt thì mất ngay và không được xử lý; bật lại thì xử lý lại', async () => {
      const note = await create();
      await index.sync();
      const url = `${NOTES}/${note.id}`;
      const off = data<KnowledgeNoteDetail>(
        await admin.patch(url, { isActive: false, updatedAt: note.updatedAt }),
      );
      expect(off.status).toBe('DISABLED');
      await index.sync();
      expect(await chunksOf(note.id)).toEqual([]);
      await admin.patch(url, { isActive: true, updatedAt: off.updatedAt });
      await index.sync();
      expect((await get(note.id)).status).toBe('READY');
      expect(await chunksOf(note.id)).toHaveLength(1);
    });

    it('xóa ghi chú thì các đoạn mất theo', async () => {
      const note = await create();
      await index.sync();
      await admin.delete(`${NOTES}/${note.id}`);
      expect(await chunksOf(note.id)).toEqual([]);
    });

    it.each(['sửa', 'tắt', 'xóa'])(
      '%s trong lúc đang tạo vector: bỏ kết quả bản cũ',
      async (action) => {
        const note = await create();
        const url = `${NOTES}/${note.id}`;
        const embed = ai.embed.bind(ai);
        vi.spyOn(ai, 'embed').mockImplementationOnce(async (request) => {
          const vectors = await embed(request);
          const { updatedAt } = note;
          if (action === 'sửa') await admin.patch(url, { content: 'Bản mới nhất.', updatedAt });
          if (action === 'tắt') await admin.patch(url, { isActive: false, updatedAt });
          if (action === 'xóa') await admin.delete(url);
          return vectors;
        });
        await index.sync();
        expect(await chunksOf(note.id)).toEqual([]);
        await index.sync();
        expect((await chunksOf(note.id)).map((chunk) => chunk.content)).toEqual(
          action === 'sửa' ? ['Bản mới nhất.'] : [],
        );
      },
    );

    it('một ghi chú lỗi không chặn bài khác; bấm thử lại thì thành công', async () => {
      const [ok, bad] = [await create(), await create({ content: 'Bài này lỗi.' })];
      const embed = ai.embed.bind(ai);
      const spy = vi
        .spyOn(ai, 'embed')
        .mockImplementation((request) =>
          request.items[0].text === 'Bài này lỗi.'
            ? Promise.reject(new AppException(ErrorCode.AI_UNAVAILABLE))
            : embed(request),
        );
      await index.sync();
      expect((await get(ok.id)).status).toBe('READY');
      expect((await get(bad.id)).status).toBe('FAILED');

      // Chưa đủ 10 phút thì không tự gọi lại
      spy.mockRestore();
      await index.sync();
      expect((await get(bad.id)).status).toBe('FAILED');
      const retried = await admin.post(`${NOTES}/${bad.id}/retry`);
      expect(data<KnowledgeNoteDetail>(retried).status).toBe('PROCESSING');
      await index.sync();
      expect((await get(bad.id)).status).toBe('READY');
    });

    it('lỗi quá 10 phút thì tự thử lại', async () => {
      const note = await create();
      await prisma.knowledgeNote.update({
        where: { id: note.id },
        data: { indexStatus: 'FAILED', indexFailedAt: new Date(Date.now() - 11 * 60_000) },
      });
      await index.sync();
      expect((await get(note.id)).status).toBe('READY');
    });

    it('hết lượt trong ngày thì vẫn đang xử lý, không bị coi là lỗi', async () => {
      const note = await create();
      vi.spyOn(ai, 'embed').mockRejectedValue(
        new AppException(ErrorCode.AI_UNAVAILABLE, 'hết lượt', { resetAt: '2026-12-28T08:00:00Z' }),
      );
      await index.sync({ explanations: false });
      expect((await get(note.id)).status).toBe('PROCESSING');
      const res = await admin.post('/admin/knowledge/search', { question: 'despite' });
      expect(errorOf(res).code).toBe('AI_UNAVAILABLE');
    });

    it('ghi chú được xử lý trước lời giải thích', async () => {
      await createExam(prisma, teacherId);
      await create({ content: 'Ghi chú làm trước.' });
      const spy = vi.spyOn(ai, 'embed');
      await index.sync();
      expect(spy.mock.calls[0][0].items[0].text).toBe('Ghi chú làm trước.');
      expect(spy.mock.calls.length).toBeGreaterThan(1);
    });

    it('một ghi chú dài chiếm tối đa 2 chỗ trong kết quả', async () => {
      const paragraph = 'despite although '.repeat(45).trim();
      const long = await create({ content: [1, 2, 3, 4].map(() => paragraph).join('\n\n') });
      const short = await create({ content: 'despite và although trong một câu khác hẳn.' });
      await index.sync();
      expect(await chunksOf(long.id)).toHaveLength(4);
      const hits = await trySearch('despite although');
      expect(hits.filter((hit) => hit.noteId === long.id)).toHaveLength(2);
      expect(hits.some((hit) => hit.noteId === short.id)).toBe(true);
    });
  });

  describe('Quyền xem lời giải thích', () => {
    const QUESTION = 'E2E question: The report ready';
    const { FULL, PART } = AttemptMode;
    let studentId: string;

    beforeEach(async () => {
      studentId = (await createUser(prisma, RoleCode.STUDENT)).id;
    });

    const attempt = (examId: string, status: AttemptStatus, sectionId?: string) =>
      prisma.examAttempt.create({
        data: {
          studentId,
          examId,
          status,
          startedAt: new Date(Date.now() - 60_000),
          mode: sectionId ? PART : FULL,
          sectionId,
          ...(sectionId ? {} : { expiresAt: new Date(Date.now() + 600_000) }),
          ...(status === AttemptStatus.SUBMITTED || status === AttemptStatus.GRADED
            ? { submittedAt: new Date(), scaledScore: 50 }
            : {}),
        },
      });
    const found = async (id = studentId) =>
      (await search.searchForStudent(id, QUESTION)).map((hit) => hit.questionId);

    it('chỉ học viên đã nộp đề mới tìm ra lời giải thích của đề đó', async () => {
      const { examId } = await createExam(prisma, teacherId);
      await index.sync();
      expect(await found()).toEqual([]);
      await attempt(examId, AttemptStatus.SUBMITTED);
      expect(await found()).toHaveLength(3);
      const other = await createUser(prisma, RoleCode.STUDENT);
      expect(await found(other.id)).toEqual([]);
    });

    it('bài đã hủy, bài chưa nộp không mở quyền', async () => {
      const { examId } = await createExam(prisma, teacherId);
      await index.sync();
      await attempt(examId, AttemptStatus.CANCELLED);
      expect(await found()).toEqual([]);
      const running = await attempt(examId, AttemptStatus.IN_PROGRESS);
      expect(await found()).toEqual([]);
      await prisma.examAttempt.update({
        where: { id: running.id },
        data: { status: AttemptStatus.GRADED, submittedAt: new Date(), scaledScore: 50 },
      });
      expect(await found()).toHaveLength(3);
    });

    it('luyện một Part không mở quyền các Part khác', async () => {
      const exam = await createSpeakingExam(prisma, teacherId);
      await index.sync();
      await attempt(exam.examId, AttemptStatus.GRADED, exam.speakingSectionId);
      expect(await found()).toEqual([]);
      const reading = await prisma.examSection.findFirstOrThrow({
        where: { examId: exam.examId, skill: 'READING' },
      });
      await attempt(exam.examId, AttemptStatus.GRADED, reading.id);
      expect(await found()).toHaveLength(1);
    });

    it('câu đang nằm trong bài chưa nộp thì bị ẩn, dù đã từng nộp', async () => {
      const { examId, sectionId } = await createExam(prisma, teacherId);
      await index.sync();
      await attempt(examId, AttemptStatus.SUBMITTED);
      const running = await attempt(examId, AttemptStatus.IN_PROGRESS, sectionId);
      expect(await found()).toEqual([]);
      await prisma.examAttempt.update({
        where: { id: running.id },
        data: { status: AttemptStatus.CANCELLED },
      });
      expect(await found()).toHaveLength(3);
    });

    it('câu đã xóa không còn tìm thấy, kể cả khi kho chưa kịp cập nhật', async () => {
      const { examId } = await createExam(prisma, teacherId, { questionCount: 1 });
      await index.sync();
      await attempt(examId, AttemptStatus.SUBMITTED);
      const [questionId] = await found();
      await prisma.question.update({
        where: { id: questionId as string },
        data: { deletedAt: new Date() },
      });
      expect(await found()).toEqual([]);
    });

    it('học viên mới tìm được ghi chú; câu không liên quan thì không có tài liệu', async () => {
      const note = await create({ title: 'Despite', content: 'despite cộng cụm danh từ' });
      await index.sync();
      const hits = await search.searchForStudent(studentId, 'despite cụm danh từ');
      expect(hits.map((hit) => hit.noteId)).toEqual([note.id]);
      expect(await search.searchForStudent(studentId, 'phở bò Hà Nội')).toEqual([]);
    });

    it('ô thử tìm kiếm của admin không trả lời giải thích', async () => {
      await createExam(prisma, teacherId);
      await index.sync();
      expect(await trySearch(QUESTION)).toEqual([]);
    });

    it('che thông tin liên hệ trước khi gửi; tìm lỗi thì trả rỗng', async () => {
      const spy = vi.spyOn(ai, 'embed');
      await search.searchForStudent(studentId, 'Gọi 0912345678 hoặc a@b.com, despite là gì?');
      expect(spy.mock.calls[0][0].items).toEqual([
        { text: 'Gọi [số điện thoại] hoặc [email], despite là gì?' },
      ]);
      spy.mockRejectedValue(new AppException(ErrorCode.AI_UNAVAILABLE));
      await expect(search.searchForStudent(studentId, 'despite')).resolves.toEqual([]);
    });
  });
});

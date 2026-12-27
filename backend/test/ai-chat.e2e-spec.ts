import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { io, type Socket } from 'socket.io-client';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { RoleCode } from '../src/common/constants/roles.js';
import { KnowledgeNoteCategory } from '../src/generated/prisma/enums.js';
import { AiProvider, AiProviderError } from '../src/infra/ai/ai-provider.js';
import type { AiProviderStreamRequest, AiStreamChunk } from '../src/infra/ai/ai.types.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { SETTING_DEFAULTS } from '../src/infra/settings/settings.schema.js';
import type {
  ChatConversationDetail,
  ChatConversationItem,
  ChatEvents,
  ChatExchange,
  ChatMessageItem,
  ChatMessagePage,
  ChatNoteSource,
  ChatStatus,
} from '../src/modules/ai-chat/ai-chat.types.js';
import type { AttemptDetail, AttemptReview } from '../src/modules/attempts/attempts.types.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import { KnowledgeIndexService } from '../src/modules/knowledge/knowledge-index.service.js';
import {
  api,
  createAdmin,
  createExam,
  createSpeakingSwExam,
  createTestApp,
  createUser,
  createWritingExam,
  data,
  errorOf,
  webm,
  type ExamFixture,
} from './e2e/helpers.js';

const WAIT_MS = 15_000;
type Client = ReturnType<typeof api>;
type Step = string | AiProviderError | Promise<unknown>;

describe('Trợ giảng AI: /ai/chat và Socket.IO /chat (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let baseUrl: string;
  let teacherId: string;
  let exam: ExamFixture;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await app.listen(0);
    baseUrl = `http://127.0.0.1:${((app.getHttpServer() as unknown as Server).address() as AddressInfo).port}`;
    teacherId = (await createUser(prisma, RoleCode.TEACHER)).id;
    exam = await createExam(prisma, teacherId);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const socket of sockets.splice(0)) socket.close();
  });

  afterAll(async () => {
    await app.close();
  });

  /** Cấp token thẳng: file này tạo nhiều tài khoản, đăng nhập thật sẽ chạm giới hạn số lần */
  function tokenOf(id: string, role: RoleCode): Promise<string> {
    const user = { id, role, mustChangePassword: false, pendingApproval: false };
    return app.get(TokenService).signAccessToken(user);
  }

  async function newStudent(fullName = 'Nguyễn Thanh Mai') {
    const user = await createUser(prisma, RoleCode.STUDENT);
    await prisma.user.update({ where: { id: user.id }, data: { fullName } });
    const token = await tokenOf(user.id, RoleCode.STUDENT);
    return { ...user, token, client: api(app, token) };
  }

  function connect(token: string): Promise<Socket> {
    const socket = io(`${baseUrl}/chat`, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    sockets.push(socket);
    return new Promise((resolve, reject) => {
      socket.once('connect', () => resolve(socket));
      socket.once('connect_error', reject);
    });
  }

  function next<E extends keyof ChatEvents>(socket: Socket, event: E): Promise<ChatEvents[E]> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Hết thời gian chờ ${event}`)), WAIT_MS);
      (socket as { once(event: string, listener: (payload: ChatEvents[E]) => void): void }).once(
        event,
        (payload) => {
          clearTimeout(timer);
          resolve(payload);
        },
      );
    });
  }

  /** Thay câu trả lời của AI bằng kịch bản; Promise: chờ xong mới phát tiếp */
  function script(...runs: Step[][]) {
    const requests: AiProviderStreamRequest[] = [];
    vi.spyOn(app.get(AiProvider), 'streamText').mockImplementation(
      async function* (request): AsyncGenerator<AiStreamChunk> {
        requests.push(request);
        for (const step of runs.shift() ?? ['Trả lời']) {
          if (step instanceof AiProviderError) throw step;
          if (typeof step === 'string') yield { text: step };
          else await step;
        }
      },
    );
    return requests;
  }

  const forever = () => new Promise(() => {});
  const refused = () => new AiProviderError('sai yêu cầu', 400);

  async function open(client: Client, body: object = {}): Promise<ChatConversationDetail> {
    const res = await client.post('/ai/chat/conversations', body);
    expect(res.status).toBe(200);
    return data<ChatConversationDetail>(res);
  }

  const post = (
    client: Client,
    id: string,
    content = 'Khi nào dùng despite?',
    clientId: string = randomUUID(),
  ) => client.post(`/ai/chat/conversations/${id}/messages`, { clientId, content });

  async function send(client: Client, id: string, content?: string): Promise<ChatExchange> {
    const res = await post(client, id, content);
    expect(res.status).toBe(201);
    return data<ChatExchange>(res);
  }

  async function page(client: Client, id: string, query = ''): Promise<ChatMessagePage> {
    const res = await client.get(`/ai/chat/conversations/${id}/messages${query}`);
    expect(res.status).toBe(200);
    return data<ChatMessagePage>(res);
  }

  /** Chờ tới khi câu trả lời thỏa điều kiện, đọc thẳng từ CSDL (dùng được cả khi đang bị khóa) */
  async function until(id: string, match: (row: { status: string; content: string }) => boolean) {
    const deadline = Date.now() + WAIT_MS;
    for (;;) {
      const row = await prisma.chatMessage.findUniqueOrThrow({ where: { id } });
      if (match(row)) return row;
      if (Date.now() > deadline) throw new Error(`Câu trả lời vẫn ở ${row.status}`);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  const finished = (id: string) => until(id, (row) => row.status !== 'STREAMING');

  async function ask(client: Client, id: string, content?: string) {
    const { reply } = await send(client, id, content);
    return finished(reply.id);
  }

  const used = async (client: Client) =>
    data<ChatStatus>(await client.get('/ai/chat/status')).quota.used;

  async function begin(client: Client, examId: string, body: object = { mode: 'FULL' }) {
    const res = await client.post(`/exams/${examId}/attempts`, body);
    expect(res.status).toBe(201);
    return data<AttemptDetail>(res);
  }

  /** Bài đã nộp của đề trắc nghiệm: câu đầu chọn sai (B) */
  async function submitted(client: Client, fixture = exam): Promise<string> {
    const { id } = await begin(client, fixture.examId);
    const [first] = fixture.questions;
    await client.put(`/attempts/${id}/answers/${first.examQuestionId}`, {
      selectedOptionId: first.wrongOptionId,
    });
    expect((await client.post(`/attempts/${id}/submit`)).status).toBe(200);
    return id;
  }

  describe('Quyền và hội thoại', () => {
    it('giáo viên, admin, khách không vào được; socket cũng từ chối', async () => {
      const teacher = await createUser(prisma, RoleCode.TEACHER);
      const teacherToken = await tokenOf(teacher.id, RoleCode.TEACHER);
      const adminToken = await tokenOf((await createAdmin(prisma)).id, RoleCode.ADMIN);
      for (const token of [teacherToken, adminToken]) {
        expect((await api(app, token).get('/ai/chat/conversations')).status).toBe(403);
        expect((await api(app, token).post('/ai/chat/conversations')).status).toBe(403);
        await expect(connect(token)).rejects.toThrow('UNAUTHORIZED');
      }
      expect((await api(app).get('/ai/chat/status')).status).toBe(401);
      await expect(connect('sai')).rejects.toThrow('UNAUTHORIZED');
    });

    it('không đụng được hội thoại của người khác', async () => {
      const owner = await newStudent();
      const other = await newStudent();
      const { id } = await open(owner.client);
      const reply = await ask(owner.client, id);
      const url = `/ai/chat/conversations/${id}`;
      const results = await Promise.all([
        other.client.get(url),
        other.client.get(`${url}/messages`),
        other.client.patch(url, { title: 'x' }),
        other.client.delete(url),
        post(other.client, id),
        other.client.post(`${url}/messages/${reply.id}/stop`),
        other.client.post(`${url}/messages/${reply.id}/retry`),
      ]);
      for (const res of results) {
        expect(res.status).toBe(404);
        expect(errorOf(res).code).toBe('CHAT_CONVERSATION_NOT_FOUND');
      }
      expect((await page(owner.client, id)).items).toHaveLength(2);
    });

    it('hỏi chung: dùng lại hội thoại trống, tên lấy từ tin đầu, đổi tên, xóa hẳn', async () => {
      const { client } = await newStudent();
      const first = await open(client);
      expect(first).toMatchObject({ title: null, question: null, locked: false });
      expect((await open(client)).id).toBe(first.id);
      expect(data(await client.get('/ai/chat/conversations'))).toEqual([]);

      await ask(client, first.id, 'Khi nào dùng despite?');
      const second = await open(client);
      expect(second.id).not.toBe(first.id);
      await ask(client, second.id, 'Mẹo làm Part 7');
      const titles = async () =>
        data<ChatConversationItem[]>(await client.get('/ai/chat/conversations')).map(
          (c) => c.title,
        );
      expect(await titles()).toEqual(['Mẹo làm Part 7', 'Khi nào dùng despite?']);

      const url = `/ai/chat/conversations/${first.id}`;
      expect((await client.patch(url, { title: '  Despite  ' })).status).toBe(200);
      expect((await client.patch(url, { title: ' ' })).status).toBe(400);
      expect((await client.patch(url, { title: 'x'.repeat(101) })).status).toBe(400);
      expect(await titles()).toEqual(['Mẹo làm Part 7', 'Despite']);

      expect((await client.delete(url)).status).toBe(200);
      expect((await client.get(url)).status).toBe(404);
      expect(await prisma.chatMessage.count({ where: { conversationId: first.id } })).toBe(0);
    });

    it('gắn câu hỏi: chỉ bài đã nộp của mình, mở lại vào hội thoại cũ, đánh số như trang xem lại', async () => {
      const { client } = await newStudent();
      const other = await newStudent();
      const examQuestionId = exam.questions[2].examQuestionId;
      const attempt = await begin(client, exam.examId);
      const body = { attemptId: attempt.id, examQuestionId };
      const code = async (who: Client, dto: object) =>
        errorOf(await who.post('/ai/chat/conversations', dto)).code;

      expect(await code(client, body)).toBe('ATTEMPT_NOT_SUBMITTED');
      await client.post(`/attempts/${attempt.id}/submit`);
      expect(await code(other.client, body)).toBe('ATTEMPT_NOT_FOUND');
      expect(await code(client, { ...body, examQuestionId: randomUUID() })).toBe(
        'ATTEMPT_QUESTION_NOT_FOUND',
      );
      expect((await client.post('/ai/chat/conversations', { attemptId: attempt.id })).status).toBe(
        400,
      );

      const [first, second] = await Promise.all([open(client, body), open(client, body)]);
      expect(first).toMatchObject({
        title: 'Reading Part 5 – Câu 3',
        question: { ...body, skill: 'READING', part: 5 },
        questionNumber: 3,
        answeredWrong: false,
      });
      expect(second.id).toBe(first.id);
    });

    it('phân trang tin nhắn bằng before', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      for (const text of ['một', 'hai', 'ba']) await ask(client, id, text);
      const latest = await page(client, id, '?limit=4');
      expect(latest.hasMore).toBe(true);
      expect(latest.items.map((item) => item.role)).toEqual([
        'USER',
        'ASSISTANT',
        'USER',
        'ASSISTANT',
      ]);
      expect(latest.items[0].content).toBe('hai');
      const older = await page(client, id, `?limit=4&before=${latest.items[0].seq}`);
      expect(older.hasMore).toBe(false);
      expect(older.items.map((item) => item.content)[0]).toBe('một');
    });
  });

  describe('Trả lời từng đoạn', () => {
    it('mọi tab của học viên nhận đủ các đoạn, ghép lại bằng nội dung đã lưu; người khác không nhận', async () => {
      const student = await newStudent();
      const other = await newStudent();
      const [tab1, tab2, outsider] = await Promise.all([
        connect(student.token),
        connect(student.token),
        connect(other.token),
      ]);
      let leaked = false;
      outsider.onAny(() => (leaked = true));
      const texts = ['', ''];
      let deltas = 0;
      [tab1, tab2].forEach((tab, index) =>
        tab.on('chat:delta', ({ offset, text }: ChatEvents['chat:delta']) => {
          expect(offset).toBe(texts[index].length);
          texts[index] += text;
          deltas++;
        }),
      );
      const { id } = await open(student.client);
      const events = Promise.all([
        next(tab1, 'chat:start'),
        next(tab1, 'chat:end'),
        next(tab2, 'chat:end'),
      ]);
      const { message, reply, quota } = await send(student.client, id);
      expect(message).toMatchObject({ role: 'USER', status: 'DONE' });
      expect(reply).toMatchObject({ role: 'ASSISTANT', status: 'STREAMING', content: '' });
      expect(quota).toMatchObject({ limit: 30, used: 1 });

      const [start, end] = await events;
      expect(start).toMatchObject({ conversationId: id, message: { id: message.id } });
      expect(end).toMatchObject({ messageId: reply.id, status: 'DONE', quota: { used: 1 } });
      const saved = (await page(student.client, id)).items[1];
      expect(deltas).toBeGreaterThan(10);
      expect(texts).toEqual([saved.content, saved.content]);
      expect(end.reply).toEqual(saved);
      expect(leaked).toBe(false);
    });

    it('gửi trùng mã: một tin, một lượt; gửi tin khác khi đang trả lời: báo chờ', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      script(['Đang ', forever()]);
      const clientId = randomUUID();
      const results = await Promise.all([
        post(client, id, 'hỏi', clientId),
        post(client, id, 'hỏi', clientId),
      ]);
      expect(results.map((res) => res.status)).toEqual([201, 201]);
      const [a, b] = results.map((res) => data<ChatExchange>(res));
      expect(a.reply.id).toBe(b.reply.id);
      expect(await used(client)).toBe(1);

      const second = await open(client);
      const busy = await post(client, second.id);
      expect(busy.status).toBe(409);
      expect(errorOf(busy).code).toBe('CHAT_REPLY_IN_PROGRESS');
      expect(data<ChatStatus>(await client.get('/ai/chat/status'))).toMatchObject({
        activeConversationId: id,
        quota: { used: 1 },
      });

      // Mở tab mới giữa chừng: thấy ngay phần đã có, không phải chờ nhịp lưu
      await vi.waitFor(async () => {
        expect((await page(client, id)).items[1]).toMatchObject({
          status: 'STREAMING',
          content: 'Đang ',
        });
      });
      await client.post(`/ai/chat/conversations/${id}/messages/${a.reply.id}/stop`);
      expect((await page(client, id)).items).toHaveLength(2);
    });

    it('dừng giữa chừng: giữ phần đã có, vẫn tính lượt, gửi tiếp được', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      const requests = script(['Phần đầu ', forever()], ['xong']);
      const { reply } = await send(client, id);
      await vi.waitFor(async () => expect((await page(client, id)).items[1].content).not.toBe(''));
      const res = await client.post(`/ai/chat/conversations/${id}/messages/${reply.id}/stop`);
      expect(data<ChatMessageItem>(res)).toMatchObject({ status: 'STOPPED', content: 'Phần đầu ' });
      expect(requests[0].signal.aborted).toBe(true);
      expect(await used(client)).toBe(1);
      expect((await ask(client, id, 'tiếp')).status).toBe('DONE');
      // Phần đã dừng vẫn nằm trong lịch sử gửi AI
      expect(requests[1].messages.map((item) => item.role)).toEqual(['user', 'model', 'user']);
    });

    it('lỗi khi chưa có chữ: trả lại lượt, thử lại ghi vào chính tin đó', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      script([refused()], ['Được rồi']);
      const failed = await ask(client, id);
      expect(failed).toMatchObject({ status: 'FAILED', content: '' });
      expect(await used(client)).toBe(0);

      const url = `/ai/chat/conversations/${id}/messages/${failed.id}/retry`;
      expect((await client.post(url)).status).toBe(200);
      expect(await finished(failed.id)).toMatchObject({ status: 'DONE', content: 'Được rồi' });
      expect((await page(client, id)).items).toHaveLength(2);
      expect(await used(client)).toBe(1);
      const again = await client.post(url);
      expect(errorOf(again).code).toBe('CHAT_MESSAGE_NOT_RETRYABLE');
      expect(await used(client)).toBe(1);
    });

    it('lỗi khi đã có chữ: giữ phần đã có, đánh dấu chưa hoàn chỉnh, tính lượt', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      script(['Một nửa', new AiProviderError('đứt', 503)]);
      expect(await ask(client, id)).toMatchObject({ status: 'INCOMPLETE', content: 'Một nửa' });
      expect(await used(client)).toBe(1);
    });

    it('xóa khi đang trả lời: ngừng gọi AI rồi xóa', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      const requests = script(['Đang ', forever()]);
      const { reply } = await send(client, id);
      await vi.waitFor(() => expect(requests).toHaveLength(1));
      expect((await client.delete(`/ai/chat/conversations/${id}`)).status).toBe(200);
      expect(requests[0].signal.aborted).toBe(true);
      expect(await prisma.chatMessage.findUnique({ where: { id: reply.id } })).toBeNull();
    });

    it('máy chủ đã tắt giữa chừng: câu dang dở được đóng lại, học viên gửi tiếp được', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      const dead = async (content: string) => {
        const message = await prisma.chatMessage.create({
          data: { conversationId: id, role: 'USER', content: 'hỏi' },
        });
        return prisma.chatMessage.create({
          data: {
            conversationId: id,
            role: 'ASSISTANT',
            status: 'STREAMING',
            content,
            replyToId: message.id,
            updatedAt: new Date(Date.now() - 60_000),
          },
        });
      };
      await dead('');
      await dead('Dở dang');
      expect((await ask(client, id, 'hỏi tiếp')).status).toBe('DONE');
      expect((await page(client, id)).items.map((item) => item.status)).toEqual([
        'DONE',
        'FAILED',
        'DONE',
        'INCOMPLETE',
        'DONE',
        'DONE',
      ]);
    });

    it('tin rỗng, quá 1.000 ký tự: 400', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      expect((await post(client, id, '   ')).status).toBe(400);
      expect((await post(client, id, 'x'.repeat(1001))).status).toBe(400);
      expect((await post(client, id, 'hỏi', 'khong-phai-uuid')).status).toBe(400);
      expect(await used(client)).toBe(0);
    });
  });

  describe('Khi đang làm bài', () => {
    it('đang thi tính giờ: khóa toàn bộ; nộp xong mở lại', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      await ask(client, id);
      const attempt = await begin(client, exam.examId);
      const blocked = await Promise.all([
        client.get('/ai/chat/conversations'),
        client.get(`/ai/chat/conversations/${id}/messages`),
        post(client, id),
        client.post('/ai/chat/conversations'),
        client.get(`/ai/chat/sources/notes/${randomUUID()}`),
      ]);
      for (const res of blocked) {
        expect(res.status).toBe(409);
        expect(errorOf(res).code).toBe('CHAT_LOCKED_BY_EXAM');
      }
      const status = data<ChatStatus>(await client.get('/ai/chat/status'));
      expect(status).toMatchObject({ lockedByExam: true, quota: { used: 1 } });

      await client.post(`/attempts/${attempt.id}/submit`);
      expect(data<ChatStatus>(await client.get('/ai/chat/status')).lockedByExam).toBe(false);
      expect((await page(client, id)).items).toHaveLength(2);
    });

    it('bắt đầu thi khi đang trả lời: ngừng, giữ phần đã có, không phát nội dung ở chat:end', async () => {
      const student = await newStudent();
      const socket = await connect(student.token);
      const { id } = await open(student.client);
      const requests = script(['Phần đầu ', forever()]);
      const { reply } = await send(student.client, id);
      const end = next(socket, 'chat:end');
      await vi.waitFor(() => expect(requests).toHaveLength(1));
      const attempt = await begin(student.client, exam.examId);
      expect(await end).toMatchObject({ messageId: reply.id, status: 'INCOMPLETE', reply: null });
      await student.client.post(`/attempts/${attempt.id}/submit`);
      expect((await page(student.client, id)).items[1].content).toBe('Phần đầu ');
    });

    it('đang luyện một Part: chỉ khóa hội thoại về câu trong Part đó', async () => {
      const { client } = await newStudent();
      const attemptId = await submitted(client);
      const { examQuestionId } = exam.questions[0];
      const about = await open(client, { attemptId, examQuestionId });
      await ask(client, about.id);
      const general = await open(client);
      const practice = await begin(client, exam.examId, {
        mode: 'PART',
        sectionId: exam.sectionId,
      });

      const res = await post(client, about.id);
      expect(errorOf(res).code).toBe('CHAT_LOCKED_BY_PRACTICE');
      expect((await client.get(`/ai/chat/conversations/${about.id}/messages`)).status).toBe(409);
      expect(
        errorOf(await client.post('/ai/chat/conversations', { attemptId, examQuestionId })).code,
      ).toBe('CHAT_LOCKED_BY_PRACTICE');
      expect((await ask(client, general.id)).status).toBe('DONE');
      const list = data<ChatConversationItem[]>(await client.get('/ai/chat/conversations'));
      expect(list.map((item) => [item.id, item.locked])).toEqual([
        [general.id, false],
        [about.id, true],
      ]);

      await client.post(`/attempts/${practice.id}/submit`);
      expect((await page(client, about.id)).items).toHaveLength(2);
    });
  });

  describe('Ngữ cảnh và riêng tư', () => {
    const lastText = (requests: AiProviderStreamRequest[]) =>
      requests.at(-1)?.messages.at(-1)?.text ?? '';

    it('Reading: đúng đáp án và lựa chọn của chính học viên đang hỏi', async () => {
      const { client } = await newStudent();
      const attemptId = await submitted(client);
      const requests = script();
      const [wrong, blank] = exam.questions;
      const first = await open(client, { attemptId, examQuestionId: wrong.examQuestionId });
      await ask(client, first.id, 'Vì sao em sai câu này?');
      expect(lastText(requests)).toContain('E2E question 1');
      expect(lastText(requests)).toContain('Correct answer: A');
      expect(lastText(requests)).toMatch(/The student chose: [BCD] \(incorrect\)/);
      const second = await open(client, { attemptId, examQuestionId: blank.examQuestionId });
      expect([first.answeredWrong, second.answeredWrong]).toEqual([true, false]);
      await ask(client, second.id, 'Giải thích giúp em');
      expect(lastText(requests)).toContain('E2E question 2');
      expect(lastText(requests)).toContain('left this question blank');
    });

    it('Part 6 của đề đảo câu: gọi chỗ trống bằng đúng số câu học viên thấy', async () => {
      const { client } = await newStudent();
      const shuffled = await createExam(prisma, teacherId, { shuffleQuestions: true });
      const { topicId } = await prisma.question.findFirstOrThrow({ select: { topicId: true } });
      const section = await prisma.examSection.create({
        data: { examId: shuffled.examId, skill: 'READING', part: 6, orderIndex: 600 },
      });
      for (const block of [0, 1, 2]) {
        const group = await prisma.questionGroup.create({
          data: {
            topicId,
            authorId: teacherId,
            skill: 'READING',
            part: 6,
            status: 'ACTIVE',
            passage: `Passage ${block}: [1] and [2].`,
          },
        });
        for (const order of [1, 2]) {
          const { id: questionId } = await prisma.question.create({
            data: {
              topicId,
              authorId: teacherId,
              groupId: group.id,
              orderInGroup: order,
              type: 'SINGLE_CHOICE',
              skill: 'READING',
              part: 6,
              difficulty: 'EASY',
              status: 'ACTIVE',
              content: `Choose for blank [${order}].`,
              options: {
                create: ['A', 'B', 'C', 'D'].map((label, orderIndex) => ({
                  label,
                  content: label,
                  isCorrect: orderIndex === 0,
                  orderIndex,
                })),
              },
            },
          });
          await prisma.examQuestion.create({
            data: { sectionId: section.id, questionId, orderIndex: block * 2 + order },
          });
        }
      }
      const attemptId = await submitted(client, shuffled);
      const review = data<AttemptReview>(await client.get(`/attempts/${attemptId}/review`));
      const part6 = review.sections.find((item) => item.part === 6);
      const requests = script();
      for (const block of part6?.blocks ?? []) {
        const [first, second] = block.questions;
        const { id, questionNumber } = await open(client, {
          attemptId,
          examQuestionId: second.examQuestionId,
        });
        expect(questionNumber).toBe(second.number);
        await ask(client, id, 'Vì sao?');
        expect(lastText(requests)).toContain(`: [${first.number}] and [${second.number}].`);
        expect(lastText(requests)).toContain(`Choose for blank [${second.number}].`);
      }
      expect(part6?.blocks).toHaveLength(3);
    });

    it('Writing: có bài viết và điểm; che tên, email, số điện thoại của học viên', async () => {
      const { client, email } = await newStudent();
      const writing = await createWritingExam(prisma, teacherId);
      const attempt = await begin(client, writing.examId);
      const examQuestionId = writing.writingIds[1];
      await client.put(`/attempts/${attempt.id}/answers/${examQuestionId}`, {
        textAnswer: `Dear Sir, my name is Mai. Contact ${email} or 0912345678. Regards, Nguyen Thanh Mai`,
      });
      await client.post(`/attempts/${attempt.id}/submit`);
      const { id: attemptAnswerId } = await prisma.attemptAnswer.findFirstOrThrow({
        where: { attemptId: attempt.id, examQuestionId },
      });
      await vi.waitFor(
        async () =>
          expect(
            await prisma.answerAssessment.count({ where: { attemptAnswerId, status: 'DONE' } }),
          ).toBe(1),
        { timeout: WAIT_MS, interval: 200 },
      );

      const requests = script();
      const { id } = await open(client, { attemptId: attempt.id, examQuestionId });
      await ask(client, id, 'Em là Mai, sửa bài này giúp em');
      const sent = JSON.stringify(requests.at(-1)?.messages);
      expect(sent).toContain('Dear Sir, my name is [tên]');
      expect(sent).toMatch(/Score: [\d.]+\/4/);
      for (const secret of ['Mai', email, '0912345678', attempt.id, examQuestionId]) {
        expect(sent).not.toContain(secret);
      }
      // Hội thoại của học viên vẫn giữ nguyên chữ đã gõ
      expect((await page(client, id)).items[0].content).toBe('Em là Mai, sửa bài này giúp em');
    });

    it('Speaking: dùng lời nói đã chép ra chữ, không gửi tệp ghi âm', async () => {
      const { client } = await newStudent();
      await client.put('/me/voice-consent', {});
      const speaking = await createSpeakingSwExam(prisma, teacherId);
      const attempt = await begin(client, speaking.examId);
      const examQuestionId = speaking.speakingIds[1];
      await client.upload(
        `/attempts/${attempt.id}/answers/${examQuestionId}/audio`,
        webm(12),
        'a.webm',
      );
      await client.post(`/attempts/${attempt.id}/submit`);
      const where = {
        attemptAnswer: { attemptId: attempt.id, examQuestionId },
        status: 'DONE' as const,
      };
      await vi.waitFor(async () => expect(await prisma.answerAssessment.count({ where })).toBe(1), {
        timeout: WAIT_MS,
        interval: 200,
      });
      const { transcript } = await prisma.answerAssessment.findFirstOrThrow({ where });

      const requests = script();
      const { id } = await open(client, { attemptId: attempt.id, examQuestionId });
      await ask(client, id, 'Bài nói này cần sửa gì?');
      expect(transcript).toBeTruthy();
      expect(lastText(requests)).toContain(transcript);
      expect(requests[0].attachments).toEqual([]);
    });
  });

  describe('Tài liệu tham khảo', () => {
    it('nguồn là ghi chú đã dùng; tắt ghi chú thì câu trả lời còn nguyên, nguồn báo không còn', async () => {
      const { client } = await newStudent();
      const word = `tukhoa${randomUUID().slice(0, 6)}`;
      const note = await prisma.knowledgeNote.create({
        data: {
          title: `Ghi chú ${word}`,
          category: KnowledgeNoteCategory.GRAMMAR,
          content: `${word} cộng cụm danh từ`,
        },
      });
      await app.get(KnowledgeIndexService).sync();
      const requests = script();
      const { id } = await open(client);
      await ask(client, id, `${word} cụm danh từ`);
      expect(requests[0].messages.at(-1)?.text).toContain(`${word} cộng cụm danh từ`);
      const [source] = (await page(client, id)).items[1].sources;
      expect(source).toMatchObject({
        source: 'NOTE',
        id: note.id,
        title: note.title,
        available: true,
      });
      const detail = await client.get(`/ai/chat/sources/notes/${note.id}`);
      expect(data<ChatNoteSource>(detail)).toEqual({
        id: note.id,
        title: note.title,
        content: note.content,
      });

      await prisma.knowledgeNote.update({ where: { id: note.id }, data: { isActive: false } });
      const reply = (await page(client, id)).items[1];
      expect(reply.content).toBe('Trả lời');
      expect(reply.sources[0].available).toBe(false);
      expect((await client.get(`/ai/chat/sources/notes/${note.id}`)).status).toBe(404);
    });

    it('lời giải thích của câu khác dẫn về bài đã nộp; câu đang hỏi không tự làm nguồn', async () => {
      const student = await newStudent();
      const attemptId = await submitted(student.client);
      await app.get(KnowledgeIndexService).sync();
      const { examQuestionId } = exam.questions[0];
      const { id } = await open(student.client, { attemptId, examQuestionId });
      await ask(student.client, id, 'E2E question The report ready');
      const { sources } = (await page(student.client, id)).items[1];
      const { title } = await prisma.exam.findUniqueOrThrow({ where: { id: exam.examId } });
      const explained = sources.filter((source) => source.source === 'EXPLANATION');
      expect(explained.length).toBeGreaterThan(0);
      for (const source of explained) {
        expect(source).toMatchObject({ available: true, attemptId });
        expect(source.examQuestionId).not.toBe(examQuestionId);
        const number =
          exam.questions.findIndex((item) => item.examQuestionId === source.examQuestionId) + 1;
        expect(source.title).toBe(`Câu ${number} · ${title}`);
      }
    });

    it('tìm tài liệu lỗi: vẫn trả lời, không có nguồn', async () => {
      const { client } = await newStudent();
      vi.spyOn(app.get(AiProvider), 'embed').mockRejectedValue(new AiProviderError('hết', 429));
      const { id } = await open(client);
      expect(await ask(client, id)).toMatchObject({ status: 'DONE', sources: [] });
    });
  });

  describe('Hạn mức', () => {
    async function withSettings(values: object, run: () => Promise<void>): Promise<void> {
      const where = { group: 'ai' };
      const before = await prisma.systemSetting.findUniqueOrThrow({ where });
      await prisma.systemSetting.update({
        where,
        data: { value: { ...SETTING_DEFAULTS.ai, ...values } },
      });
      try {
        await run();
      } finally {
        await prisma.systemSetting.update({ where, data: { value: before.value as object } });
      }
    }

    it('hết lượt trong ngày: chặn kèm giờ có lượt mới, không lưu tin, vẫn xem được lịch sử', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      await withSettings({ chatDailyLimit: 1 }, async () => {
        await ask(client, id);
        const res = await post(client, id);
        expect(res.status).toBe(429);
        expect(errorOf(res)).toMatchObject({ code: 'AI_QUOTA_EXCEEDED', details: { limit: 1 } });
        expect((await page(client, id)).items).toHaveLength(2);
      });
    });

    it('không dùng vào phần giữ cho chấm Speaking/Writing', async () => {
      const { client } = await newStudent();
      const { id } = await open(client);
      const requests = script();
      // Các test trước đã dùng hơn 1 lượt: phần còn được dùng là 10% của 10
      const values = {
        dailyBudget: 10,
        swGradingReservedPercent: 90,
        explainDailyLimit: 1,
        analysisDailyLimit: 1,
        swGradingDailyLimit: 10,
        chatDailyLimit: 1,
      };
      await withSettings(values, async () => {
        const res = await post(client, id);
        expect(res.status).toBe(503);
        expect(errorOf(res).code).toBe('AI_UNAVAILABLE');
      });
      expect(requests).toEqual([]);
      expect(await used(client)).toBe(0);
    });
  });

  it('tắt máy chủ khi đang trả lời: lưu phần đã có, trả lượt nếu chưa có chữ', async () => {
    const [writing, waiting] = [await newStudent(), await newStudent()];
    const requests = script(['Phần đầu ', forever()], [forever()]);
    const first = await send(writing.client, (await open(writing.client)).id);
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    const second = await send(waiting.client, (await open(waiting.client)).id);
    await vi.waitFor(() => expect(requests).toHaveLength(2));

    await app.close();
    ({ app, prisma } = await createTestApp());
    expect(await finished(first.reply.id)).toMatchObject({
      status: 'INCOMPLETE',
      content: 'Phần đầu ',
    });
    expect((await finished(second.reply.id)).status).toBe('FAILED');
    expect(await used(api(app, waiting.token))).toBe(0);
  });
});

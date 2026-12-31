import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UserThrottlerGuard } from '../src/common/guards/user-throttler.guard.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { catalogCodesOf } from '../src/common/constants/permissions.js';
import { RoleCode } from '../src/common/constants/roles.js';
import {
  Difficulty,
  ExamKind,
  ExamStatus,
  QuestionStatus,
  QuestionType,
  ScoringScale,
  Skill,
} from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import type {
  AdminRoleItem,
  RolePermissionMatrix,
} from '../src/modules/admin-roles/admin-roles.types.js';
import type {
  PracticeRecommendations,
  PracticeSetCreated,
  PracticeSetDiscarded,
  PracticeSetItem,
} from '../src/modules/ai-practice/practice-sets.types.js';
import type {
  AttemptDetail,
  AttemptResult,
  ExamCatalogItem,
} from '../src/modules/attempts/attempts.types.js';
import { partOrder } from '../src/modules/exams/exam-structure.js';
import type { AbilityStats } from '../src/modules/progress/ability-stats.types.js';
import { api, createAdmin, createUser, data, errorOf, login } from './e2e/helpers.js';

type Client = ReturnType<typeof api>;

interface TopicFixture {
  topicId: string;
  questionIds: string[];
  /** questionId → phương án đúng, phương án sai */
  options: Map<string, { correct: string; wrong: string }>;
}

describe('Bộ luyện tập AI (e2e, SPRINT-61)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let teacherId: string;
  let teacher: Client;
  let subjectId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // Route đăng nhập giới hạn 10 lần/phút mỗi IP: file này đăng nhập nhiều hơn
      .overrideProvider(UserThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    const user = await createUser(prisma, RoleCode.TEACHER);
    teacherId = user.id;
    teacher = api(app, await login(app, user.email));
    subjectId = (await prisma.subject.findUniqueOrThrow({ where: { code: 'TOEIC' } })).id;
  });

  afterAll(async () => {
    await app.close();
  });

  async function newStudent() {
    const user = await createUser(prisma, RoleCode.STUDENT);
    return { id: user.id, client: api(app, await login(app, user.email)) };
  }

  /** Chủ đề Reading Part 5 riêng của test (ngân hàng dùng chung không ảnh hưởng số câu) */
  async function createTopic(questionCount: number): Promise<TopicFixture> {
    const topic = await prisma.topic.create({
      data: {
        subjectId,
        skill: Skill.READING,
        parts: [5],
        name: `P5 – E2E luyện tập ${randomUUID().slice(0, 8)}`,
      },
      select: { id: true },
    });
    const questionIds: string[] = [];
    const options = new Map<string, { correct: string; wrong: string }>();
    const levels = [Difficulty.EASY, Difficulty.MEDIUM, Difficulty.HARD];
    for (let i = 0; i < questionCount; i++) {
      const question = await prisma.question.create({
        data: {
          topicId: topic.id,
          authorId: teacherId,
          type: QuestionType.SINGLE_CHOICE,
          skill: Skill.READING,
          part: 5,
          difficulty: levels[i % 3],
          status: QuestionStatus.ACTIVE,
          content: `E2E practice ${i + 1}: The report ------- ready.`,
          options: {
            create: ['A', 'B', 'C', 'D'].map((label, index) => ({
              label,
              content: `Option ${label}`,
              isCorrect: index === 0,
              orderIndex: index,
            })),
          },
        },
        select: { id: true, options: { select: { id: true, isCorrect: true } } },
      });
      questionIds.push(question.id);
      options.set(question.id, {
        correct: question.options.find((option) => option.isCorrect)!.id,
        wrong: question.options.find((option) => !option.isCorrect)!.id,
      });
    }
    return { topicId: topic.id, questionIds, options };
  }

  /** Đề chuẩn (giáo viên soạn) gồm các câu cho trước */
  async function createStandardExam(questionIds: string[]): Promise<string> {
    const exam = await prisma.exam.create({
      data: {
        authorId: teacherId,
        subjectId,
        title: `E2E practice source ${randomUUID().slice(0, 8)}`,
        scoringScale: ScoringScale.PERCENT,
        durationMinutes: 30,
        shuffleQuestions: false,
        status: ExamStatus.PUBLISHED,
        publishedAt: new Date(),
        sections: {
          create: {
            skill: Skill.READING,
            part: 5,
            orderIndex: partOrder(Skill.READING, 5),
            questions: {
              create: questionIds.map((questionId, orderIndex) => ({ questionId, orderIndex })),
            },
          },
        },
      },
      select: { id: true },
    });
    return exam.id;
  }

  /** Làm hết bài đã bắt đầu: câu trong `wrong` chọn sai, còn lại đúng; nộp bài */
  async function answerAndSubmit(
    client: Client,
    attemptId: string,
    topic: TopicFixture,
    wrong: ReadonlySet<string> = new Set(),
  ): Promise<AttemptResult> {
    const detail = data<AttemptDetail>(await client.get(`/attempts/${attemptId}`));
    const examQuestions = await prisma.examQuestion.findMany({
      where: { section: { examId: detail.exam.id } },
      select: { id: true, questionId: true },
    });
    for (const item of examQuestions) {
      const option = topic.options.get(item.questionId)!;
      const saved = await client.put(`/attempts/${attemptId}/answers/${item.id}`, {
        selectedOptionId: wrong.has(item.questionId) ? option.wrong : option.correct,
        answeredAt: new Date().toISOString(),
      });
      expect(saved.status).toBe(200);
    }
    const submitted = await client.post(`/attempts/${attemptId}/submit`);
    expect(submitted.status).toBe(200);
    return data<AttemptResult>(submitted);
  }

  /** Làm đề chuẩn của chủ đề: các câu trong `wrong` sai */
  async function doStandard(
    client: Client,
    topic: TopicFixture,
    questionIds: string[],
    wrong: ReadonlySet<string>,
  ): Promise<void> {
    const examId = await createStandardExam(questionIds);
    const started = await client.post(`/exams/${examId}/attempts`, { mode: 'FULL' });
    expect(started.status).toBe(201);
    await answerAndSubmit(client, data<AttemptDetail>(started).id, topic, wrong);
  }

  async function createSet(
    client: Client,
    topicIds: string[],
    questionCount = 10,
  ): Promise<PracticeSetCreated> {
    const res = await client.post('/ai/practice-sets', { topicIds, questionCount });
    expect(res.status).toBe(201);
    return data<PracticeSetCreated>(res);
  }

  const setQuestionIds = async (examId: string) =>
    (
      await prisma.examQuestion.findMany({
        where: { section: { examId } },
        select: { questionId: true },
      })
    ).map((item) => item.questionId);

  it('gợi ý chủ đề yếu kèm số câu chưa làm; tạo bộ chỉ lấy câu chưa làm, không đếm giờ, tính %', async () => {
    const topic = await createTopic(25);
    const { client } = await newStudent();
    const done = topic.questionIds.slice(0, 10);
    // 3/10 đúng → chủ đề yếu nặng
    await doStandard(client, topic, done, new Set(done.slice(3)));

    const rec = data<PracticeRecommendations>(await client.get('/ai/recommendations'));
    expect(rec.suggestions[0]).toMatchObject({
      topicId: topic.topicId,
      reason: 'WEAK',
      severity: 'SEVERE',
      accuracy: 30,
      activeQuestions: 25,
      unseenQuestions: 15,
    });
    expect(rec.topics.some((item) => item.topicId === topic.topicId)).toBe(true);
    expect(rec).toMatchObject({
      questionCounts: [10, 20, 30],
      maxTopics: 3,
      quota: { limit: 10, used: 0, remaining: 10 },
      unfinished: null,
    });

    const created = await createSet(client, [topic.topicId]);
    expect(created).toMatchObject({
      requestedCount: 10,
      questionCount: 10,
      quota: { used: 1, remaining: 9 },
      practiceSet: {
        status: 'IN_PROGRESS',
        questionCount: 10,
        attemptCount: 0,
        skills: ['READING'],
      },
    });
    expect(created.practiceSet.title).toMatch(/^Luyện tập: Part 5 – E2E luyện tập/);
    expect(created.practiceSet.inProgressAttemptId).toBe(created.attemptId);

    const picked = await setQuestionIds(created.practiceSet.id);
    expect(picked).toHaveLength(10);
    expect(picked.every((id) => !done.includes(id))).toBe(true);

    const detail = data<AttemptDetail>(await client.get(`/attempts/${created.attemptId}`));
    expect(detail).toMatchObject({
      expiresAt: null,
      remainingSeconds: null,
      mode: 'FULL',
      exam: { id: created.practiceSet.id, kind: 'AI_PRACTICE' },
    });

    const result = await answerAndSubmit(
      client,
      created.attemptId,
      topic,
      new Set(picked.slice(0, 2)),
    );
    expect(result).toMatchObject({ scoring: 'PERCENT', scaledScore: 80, correctCount: 8 });

    // Bài luyện tập tính vào số liệu năng lực: 10 + 10 lượt câu
    const stats = data<AbilityStats>(await client.get('/me/progress/ability-stats'));
    expect(stats.topics.find((item) => item.topicId === topic.topicId)?.total).toBe(20);

    const list = data<PracticeSetItem[]>(await client.get('/ai/practice-sets'));
    expect(list[0]).toMatchObject({
      id: created.practiceSet.id,
      status: 'SUBMITTED',
      attemptCount: 1,
      inProgressAttemptId: null,
      lastResult: { scaledScore: 80, correctCount: 8 },
    });
  });

  it('đã làm hết câu: câu làm sai được ưu tiên trước câu làm đúng', async () => {
    const topic = await createTopic(12);
    const { client } = await newStudent();
    const wrong = topic.questionIds.slice(0, 4);
    await doStandard(client, topic, topic.questionIds, new Set(wrong));

    const created = await createSet(client, [topic.topicId]);
    const picked = await setQuestionIds(created.practiceSet.id);
    expect(picked).toHaveLength(10);
    for (const id of wrong) expect(picked).toContain(id);
  });

  it('ngân hàng dưới 5 câu: từ chối; từ 5 câu đến dưới số đã chọn: tạo kèm số câu thực tế', async () => {
    const { client } = await newStudent();
    const tiny = await createTopic(3);
    const res = await client.post('/ai/practice-sets', {
      topicIds: [tiny.topicId],
      questionCount: 10,
    });
    expect(res.status).toBe(422);
    expect(errorOf(res)).toMatchObject({
      code: 'PRACTICE_SET_NOT_ENOUGH_QUESTIONS',
      details: { available: 3, minimum: 5 },
    });

    const small = await createTopic(7);
    const created = await createSet(client, [small.topicId]);
    expect(created).toMatchObject({ requestedCount: 10, questionCount: 7 });
  });

  it('chủ đề không hợp lệ: Speaking/Writing, trùng, quá 3 chủ đề, số câu ngoài 10/20/30', async () => {
    const { client } = await newStudent();
    const topic = await createTopic(10);
    const writing = await prisma.topic.findFirstOrThrow({
      where: { skill: Skill.WRITING },
      select: { id: true },
    });
    const cases: [object, string][] = [
      [{ topicIds: [writing.id], questionCount: 10 }, 'topicIds'],
      [{ topicIds: [topic.topicId, topic.topicId], questionCount: 10 }, 'topicIds'],
      [
        { topicIds: [randomUUID(), randomUUID(), randomUUID(), randomUUID()], questionCount: 10 },
        'topicIds',
      ],
      [{ topicIds: [randomUUID()], questionCount: 10 }, 'topicIds'],
      [{ topicIds: [topic.topicId], questionCount: 15 }, 'questionCount'],
    ];
    for (const [body, field] of cases) {
      const res = await client.post('/ai/practice-sets', body);
      expect(res.status).toBe(400);
      expect(errorOf(res)).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [expect.objectContaining({ field })],
      });
    }
  });

  it('một bộ làm dở: tạo mới bị từ chối; bỏ bộ dở rồi tạo lại được; làm lại bộ đã nộp', async () => {
    const topic = await createTopic(20);
    const { client } = await newStudent();
    const first = await createSet(client, [topic.topicId]);

    const blocked = await client.post('/ai/practice-sets', {
      topicIds: [topic.topicId],
      questionCount: 10,
    });
    expect(blocked.status).toBe(409);
    expect(errorOf(blocked)).toMatchObject({
      code: 'PRACTICE_SET_IN_PROGRESS',
      details: { practiceSetId: first.practiceSet.id, attemptId: first.attemptId },
    });
    const rec = data<PracticeRecommendations>(await client.get('/ai/recommendations'));
    expect(rec.unfinished?.id).toBe(first.practiceSet.id);

    // Bỏ bộ chưa nộp lần nào: xóa bộ, bài làm bị hủy (không tính vào số liệu)
    const discarded = await client.delete(`/ai/practice-sets/${first.practiceSet.id}`);
    expect(discarded.status).toBe(200);
    expect(data<PracticeSetDiscarded>(discarded).removed).toBe(true);
    expect(data<PracticeSetItem[]>(await client.get('/ai/practice-sets'))).toHaveLength(0);
    expect(
      (await client.post(`/exams/${first.practiceSet.id}/attempts`, { mode: 'FULL' })).status,
    ).toBe(404);

    const second = await createSet(client, [topic.topicId]);
    await answerAndSubmit(client, second.attemptId, topic);

    // Làm lại bộ đã nộp: bài mới, cùng bộ câu
    const redo = await client.post(`/exams/${second.practiceSet.id}/attempts`, { mode: 'FULL' });
    expect(redo.status).toBe(201);
    const redoId = data<AttemptDetail>(redo).id;
    expect(redoId).not.toBe(second.attemptId);
    expect(data<AttemptDetail>(redo).expiresAt).toBeNull();

    // Đang làm lại thì cũng là bộ làm dở; bỏ thì chỉ hủy bài làm lại, giữ bộ và kết quả cũ
    expect(
      (await client.post('/ai/practice-sets', { topicIds: [topic.topicId], questionCount: 10 }))
        .status,
    ).toBe(409);
    const dropRedo = await client.delete(`/ai/practice-sets/${second.practiceSet.id}`);
    expect(data<PracticeSetDiscarded>(dropRedo).removed).toBe(false);
    const [item] = data<PracticeSetItem[]>(await client.get('/ai/practice-sets'));
    expect(item).toMatchObject({ id: second.practiceSet.id, status: 'SUBMITTED', attemptCount: 1 });
    // Không còn gì để bỏ
    expect((await client.delete(`/ai/practice-sets/${second.practiceSet.id}`)).status).toBe(409);

    // Đang có bộ dở khác thì không làm lại bộ cũ được
    const third = await createSet(client, [topic.topicId]);
    const redoBlocked = await client.post(`/exams/${second.practiceSet.id}/attempts`, {
      mode: 'FULL',
    });
    expect(redoBlocked.status).toBe(409);
    expect(errorOf(redoBlocked)).toMatchObject({
      code: 'PRACTICE_SET_IN_PROGRESS',
      details: { practiceSetId: third.practiceSet.id },
    });
  });

  it('tối đa 10 bộ mới mỗi ngày (kể cả bộ đã bỏ); làm lại bộ cũ không bị chặn', async () => {
    const topic = await createTopic(20);
    const { id, client } = await newStudent();
    const kept = await createSet(client, [topic.topicId]);
    await answerAndSubmit(client, kept.attemptId, topic);
    // 9 bộ đã bỏ trong hôm nay
    for (let i = 0; i < 9; i++) {
      await prisma.exam.create({
        data: {
          kind: ExamKind.AI_PRACTICE,
          ownerStudentId: id,
          subjectId,
          title: 'Luyện tập: đã bỏ',
          scoringScale: ScoringScale.PERCENT,
          durationMinutes: 10,
          status: ExamStatus.PUBLISHED,
          publishedAt: new Date(),
          deletedAt: new Date(),
        },
      });
    }

    const res = await client.post('/ai/practice-sets', {
      topicIds: [topic.topicId],
      questionCount: 10,
    });
    expect(res.status).toBe(429);
    expect(errorOf(res)).toMatchObject({
      code: 'PRACTICE_SET_DAILY_LIMIT',
      details: { limit: 10, resetAt: expect.any(String) as unknown },
    });
    const rec = data<PracticeRecommendations>(await client.get('/ai/recommendations'));
    expect(rec.quota).toMatchObject({ used: 10, remaining: 0 });

    expect(
      (await client.post(`/exams/${kept.practiceSet.id}/attempts`, { mode: 'FULL' })).status,
    ).toBe(201);
  });

  it('bộ riêng của học viên: không lẫn vào danh sách đề, trang giáo viên; người khác không làm được', async () => {
    const topic = await createTopic(10);
    const owner = await newStudent();
    const other = await newStudent();
    const created = await createSet(owner.client, [topic.topicId]);
    const setId = created.practiceSet.id;

    const catalog = data<ExamCatalogItem[]>(await owner.client.get('/exams?limit=100'));
    expect(catalog.some((exam) => exam.id === setId)).toBe(false);
    expect((await owner.client.get(`/exams/${setId}`)).status).toBe(404);
    const teacherExams = data<{ id: string }[]>(await teacher.get('/teacher/exams?limit=100'));
    expect(teacherExams.some((exam) => exam.id === setId)).toBe(false);

    const res = await other.client.post(`/exams/${setId}/attempts`, { mode: 'FULL' });
    expect(res.status).toBe(404);
    expect(errorOf(res).code).toBe('EXAM_NOT_FOUND');
    expect((await other.client.get(`/attempts/${created.attemptId}`)).status).toBe(404);
    expect((await other.client.delete(`/ai/practice-sets/${setId}`)).status).toBe(404);
    expect(data<PracticeSetItem[]>(await other.client.get('/ai/practice-sets'))).toHaveLength(0);

    // Câu trong bộ luyện tập không khóa: giáo viên vẫn xóa câu được, bộ vẫn mở lại được
    const [questionId] = await setQuestionIds(setId);
    expect((await teacher.delete(`/teacher/questions/${questionId}`)).status).toBe(200);
    expect((await owner.client.get(`/attempts/${created.attemptId}`)).status).toBe(200);
  });

  it('phân quyền: giáo viên không tạo được; học viên bị thu quyền Thêm thì bị từ chối', async () => {
    const topic = await createTopic(10);
    const body = { topicIds: [topic.topicId], questionCount: 10 };
    expect((await teacher.post('/ai/practice-sets', body)).status).toBe(403);
    expect((await teacher.get('/ai/recommendations')).status).toBe(403);

    const adminUser = await createAdmin(prisma);
    const admin = api(app, await login(app, adminUser.email));
    const roles = data<AdminRoleItem[]>(await admin.get('/admin/roles'));
    const studentRole = roles.find((role) => role.code === RoleCode.STUDENT)!;
    const save = async (permissions: string[]) => {
      const matrix = data<RolePermissionMatrix>(
        await admin.get(`/admin/roles/${studentRole.id}/permissions`),
      );
      const res = await admin.put(`/admin/roles/${studentRole.id}/permissions`, {
        permissions,
        updatedAt: matrix.role.updatedAt,
      });
      expect(res.status).toBe(200);
    };

    await save(catalogCodesOf(RoleCode.STUDENT).filter((code) => code !== 'ai-practice.create'));
    try {
      const { client } = await newStudent();
      expect((await client.post('/ai/practice-sets', body)).status).toBe(403);
      expect((await client.get('/ai/practice-sets')).status).toBe(200);
    } finally {
      await save(catalogCodesOf(RoleCode.STUDENT));
    }
  });
});

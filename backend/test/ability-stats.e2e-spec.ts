import { setTimeout as sleep } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RoleCode } from '../src/common/constants/roles.js';
import { AssessmentStatus, Grader } from '../src/generated/prisma/enums.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import type { AttemptDetail, AttemptResult } from '../src/modules/attempts/attempts.types.js';
import type { AbilityStats } from '../src/modules/progress/ability-stats.types.js';
import type { ProgressSkills } from '../src/modules/progress/progress.types.js';
import {
  api,
  createExam,
  createTestApp,
  createUser,
  createWritingExam,
  data,
  login,
  type ExamFixture,
} from './e2e/helpers.js';

const ABILITY_URL = '/me/progress/ability-stats';
/** 50 từ: FakeAi cho Writing Part 3 (mốc 250 từ) 1/5 điểm, mọi tiêu chí 1/5 */
const SHORT_ESSAY = 'I think working from home is good for many people today. '.repeat(5);

describe('Số liệu năng lực 90 ngày (e2e, SPRINT-60 phần 1)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let teacherId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    teacherId = (await createUser(prisma, RoleCode.TEACHER)).id;
  });

  afterAll(async () => {
    await app.close();
  });

  async function newStudent() {
    const user = await createUser(prisma, RoleCode.STUDENT);
    return { id: user.id, client: api(app, await login(app, user.email)) };
  }

  async function abilityOf(client: ReturnType<typeof api>): Promise<AbilityStats> {
    const res = await client.get(ABILITY_URL);
    expect(res.status).toBe(200);
    return data<AbilityStats>(res);
  }

  /**
   * Làm cả đề trắc nghiệm: `correct` câu đầu đúng, các câu sau sai, chỉ trả lời `answered` câu đầu
   * (còn lại bỏ trống); dời lúc nộp về `daysAgo` ngày trước
   */
  async function doChoiceAttempt(
    client: ReturnType<typeof api>,
    exam: ExamFixture,
    correct: number,
    daysAgo: number,
    answered = exam.questions.length,
  ): Promise<void> {
    const started = await client.post(`/exams/${exam.examId}/attempts`, { mode: 'FULL' });
    expect(started.status).toBe(201);
    const attemptId = data<AttemptDetail>(started).id;
    for (const [index, question] of exam.questions.slice(0, answered).entries()) {
      const saved = await client.put(`/attempts/${attemptId}/answers/${question.examQuestionId}`, {
        selectedOptionId: index < correct ? question.correctOptionId : question.wrongOptionId,
        answeredAt: new Date().toISOString(),
      });
      expect(saved.status).toBe(200);
    }
    expect((await client.post(`/attempts/${attemptId}/submit`)).status).toBe(200);
    // Dời cả lúc bắt đầu, hạn nộp (CHECK: nộp không trước lúc bắt đầu, hạn sau lúc bắt đầu)
    await prisma.$executeRaw`
      UPDATE exam_attempts
      SET started_at = started_at - make_interval(days => ${daysAgo}),
          expires_at = expires_at - make_interval(days => ${daysAgo}),
          submitted_at = submitted_at - make_interval(days => ${daysAgo})
      WHERE id = ${attemptId}::uuid`;
  }

  it('học viên mới: đủ 4 kỹ năng ở trạng thái chưa làm, chưa đủ dữ liệu, không có điểm yếu', async () => {
    const { client } = await newStudent();
    const stats = await abilityOf(client);

    expect(stats.enoughData).toBe(false);
    expect(stats.skills.map((s) => [s.skill, s.dataStatus])).toEqual([
      ['LISTENING', 'NONE'],
      ['READING', 'NONE'],
      ['SPEAKING', 'NONE'],
      ['WRITING', 'NONE'],
    ]);
    expect(stats.topics).toEqual([]);
    expect(stats.weaknesses).toEqual([]);
    expect(stats.thresholds).toMatchObject({ windowDays: 90, recentDays: 30 });
  });

  it('trắc nghiệm: chỉ tính 90 ngày, chủ đề sai nhiều thành điểm yếu, xu hướng theo hai kỳ', async () => {
    const { client } = await newStudent();
    const exam = await createExam(prisma, teacherId, { questionCount: 5 });
    await doChoiceAttempt(client, exam, 0, 100); // quá 90 ngày: không tính
    await doChoiceAttempt(client, exam, 5, 60); // kỳ trước: 5/5
    await doChoiceAttempt(client, exam, 1, 10); // kỳ gần đây: 1/5

    const stats = await abilityOf(client);
    expect(stats.skills.find((s) => s.skill === 'READING')).toMatchObject({
      dataStatus: 'LOW',
      samples: 10,
      rate: 60,
    });
    expect(stats.enoughData).toBe(false); // 10 lượt câu, chưa tới 20

    const [topic] = stats.topics;
    expect(topic).toMatchObject({
      name: 'P5/P6 – Từ loại',
      total: 10,
      correct: 6,
      accuracy: 60,
      assessment: 'WEAK',
      severity: 'MODERATE',
    });
    expect(topic.trend).toMatchObject({
      direction: 'DECLINING',
      recent: 20,
      previous: 100,
      delta: -80,
    });
    expect(stats.weaknesses[0]).toMatchObject({
      kind: 'TOPIC',
      topicId: topic.topicId,
      rate: 60,
      gap: 20,
    });
    // Câu của đề mẫu đều Dễ: đúng 60% → hổng kiến thức nền
    expect(stats.foundationGaps).toEqual([
      expect.objectContaining({ skill: 'READING', difficulty: 'EASY', total: 10, accuracy: 60 }),
    ]);
    expect(stats.parts).toEqual([
      expect.objectContaining({ skill: 'READING', part: 5, total: 10 }),
    ]);

    // Trang Tiến độ (toàn bộ lịch sử) vẫn tính cả bài 100 ngày trước như cũ
    const progress = data<ProgressSkills>(await client.get('/me/progress/skills?range=all'));
    expect(progress.overview.choiceTotal).toBe(15);
  });

  it('Writing: điểm theo dạng câu, tiêu chí; giáo viên sửa điểm thì dùng điểm giáo viên', async () => {
    const { client } = await newStudent();
    const exam = await createWritingExam(prisma, teacherId);
    const part3 = await prisma.examSection.findFirstOrThrow({
      where: { examId: exam.examId, part: 3 },
      select: { id: true },
    });

    const attemptIds: string[] = [];
    for (let i = 0; i < 3; i++) {
      const started = await client.post(`/exams/${exam.examId}/attempts`, {
        mode: 'PART',
        sectionId: part3.id,
      });
      expect(started.status).toBe(201);
      const attempt = data<AttemptDetail>(started);
      const examQuestionId = attempt.paper.sections[0].blocks[0].questions[0].examQuestionId;
      await client.put(`/attempts/${attempt.id}/answers/${examQuestionId}`, {
        textAnswer: SHORT_ESSAY,
        answeredAt: new Date().toISOString(),
      });
      expect((await client.post(`/attempts/${attempt.id}/submit`)).status).toBe(200);
      attemptIds.push(attempt.id);
    }
    // Chờ worker chấm xong cả 3 bài (FakeAiProvider)
    for (const attemptId of attemptIds) {
      const until = Date.now() + 25_000;
      for (;;) {
        const result = data<AttemptDetail>(await client.get(`/attempts/${attemptId}`))
          .result as AttemptResult;
        if (result.status === 'GRADED') break;
        if (Date.now() > until) throw new Error('Hết thời gian chờ chấm Writing');
        await sleep(300);
      }
    }

    let stats = await abilityOf(client);
    expect(stats.enoughData).toBe(true); // 3 câu Writing đã có điểm
    expect(stats.skills.find((s) => s.skill === 'WRITING')).toMatchObject({
      dataStatus: 'ENOUGH',
      samples: 3,
      rate: 20,
      pending: 0,
      skipped: 0,
      highSkip: false,
    });
    expect(stats.openParts[0]).toMatchObject({
      skill: 'WRITING',
      part: 3,
      percent: 20,
      blank: 0,
      assessment: 'WEAK',
      severity: 'SEVERE',
    });
    expect(stats.criteria.map((c) => [c.key, c.average, c.assessment])).toEqual([
      ['grammar', 1, 'WEAK'],
      ['vocabulary', 1, 'WEAK'],
      ['coherence', 1, 'WEAK'],
      ['task', 1, 'WEAK'],
    ]);
    expect(stats.weaknesses).toHaveLength(5);
    expect(stats.weaknesses[0]).toMatchObject({ kind: 'OPEN_PART', part: 3, gap: 40 });

    // Giáo viên chấm lại một câu: 5/5, chỉ nhập tiêu chí ngữ pháp
    const answer = await prisma.attemptAnswer.findFirstOrThrow({
      where: { attemptId: attemptIds[0] },
      select: { id: true },
    });
    await prisma.answerAssessment.create({
      data: {
        attemptAnswerId: answer.id,
        grader: Grader.TEACHER,
        status: AssessmentStatus.DONE,
        score: 5,
        maxScore: 5,
        criteria: { grammar: 5 },
        reviewedBy: teacherId,
        gradedAt: new Date(),
      },
    });

    stats = await abilityOf(client);
    // (5 + 1 + 1) / 15 = 46,7% → vẫn yếu nhưng mức vừa
    expect(stats.openParts[0]).toMatchObject({ percent: 46.7, severity: 'MODERATE' });
    // Ngữ pháp theo giáo viên (5, 1, 1); từ vựng giáo viên bỏ trống nên lấy của AI (1, 1, 1)
    expect(stats.criteria.find((c) => c.key === 'grammar')).toMatchObject({ average: 2.33 });
    expect(stats.criteria.find((c) => c.key === 'vocabulary')).toMatchObject({ average: 1 });
  });

  it('bỏ trống nhiều: tách khỏi làm sai bằng cờ highSkip', async () => {
    const { client } = await newStudent();
    const exam = await createExam(prisma, teacherId, { questionCount: 5 });
    // 2 bài, mỗi bài chỉ làm 2/5 câu (1 đúng, 1 sai), bỏ trống 3 câu → 6/10 lượt câu bỏ trống
    await doChoiceAttempt(client, exam, 1, 1, 2);
    await doChoiceAttempt(client, exam, 1, 2, 2);

    const stats = await abilityOf(client);
    expect(stats.skills.find((s) => s.skill === 'READING')).toMatchObject({
      samples: 10,
      rate: 20,
      skipped: 6,
      skipRate: 60,
      highSkip: true,
    });
    // Kỹ năng chưa làm thì không có cờ bỏ trống
    expect(stats.skills.find((s) => s.skill === 'LISTENING')).toMatchObject({
      skipped: 0,
      highSkip: false,
    });
  });

  it('chỉ học viên xem được, và chỉ số liệu của chính mình', async () => {
    const owner = await newStudent();
    const exam = await createExam(prisma, teacherId, { questionCount: 5 });
    await doChoiceAttempt(owner.client, exam, 2, 1);
    expect((await abilityOf(owner.client)).topics).toHaveLength(1);

    const other = await newStudent();
    expect((await abilityOf(other.client)).topics).toEqual([]);

    const teacher = await createUser(prisma, RoleCode.TEACHER);
    const teacherClient = api(app, await login(app, teacher.email));
    expect((await teacherClient.get(ABILITY_URL)).status).toBe(403);
    expect((await api(app).get(ABILITY_URL)).status).toBe(401);
  });
});

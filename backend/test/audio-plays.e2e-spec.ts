import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RoleCode } from '../src/common/constants/roles.js';
import { ExamKind, ScoringScale, Skill } from '../src/generated/prisma/enums.js';
import type { PrismaService } from '../src/infra/prisma/prisma.service.js';
import type {
  AttemptAudioPlayItem,
  AttemptDetail,
} from '../src/modules/attempts/attempts.types.js';
import { api, createExam, createTestApp, createUser, data, errorOf, login } from './e2e/helpers.js';

describe('Listening chỉ nghe 1 lần ở đề full test (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let teacherId: string;
  let studentId: string;
  let studentEmail: string;
  let student: ReturnType<typeof api>;
  let otherStudent: ReturnType<typeof api>;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    teacherId = (await createUser(prisma, RoleCode.TEACHER)).id;
    ({ id: studentId, email: studentEmail } = await createUser(prisma, RoleCode.STUDENT));
    student = api(app, await login(app, studentEmail));
    otherStudent = api(app, await login(app, (await createUser(prisma, RoleCode.STUDENT)).email));
  });

  afterAll(async () => {
    await app.close();
  });

  /** Đề Part 5 của helper đổi thành Listening Part 2 có audio, chấm thang 10–990 */
  const createListeningExam = async (scoringScale: ScoringScale = ScoringScale.TOEIC_990) => {
    const exam = await createExam(prisma, teacherId);
    await prisma.examSection.update({
      where: { id: exam.sectionId },
      data: { skill: Skill.LISTENING, part: 2 },
    });
    await prisma.question.updateMany({
      where: { examQuestions: { some: { sectionId: exam.sectionId } } },
      data: { skill: Skill.LISTENING, part: 2, audioKey: `questions/${randomUUID()}.mp3` },
    });
    await prisma.exam.update({ where: { id: exam.examId }, data: { scoringScale } });
    return { ...exam, audioId: exam.questions[0].examQuestionId };
  };

  const start = async (examId: string, body: object = { mode: 'FULL' }) => {
    const res = await student.post(`/exams/${examId}/attempts`, body);
    expect(res.status).toBe(201);
    return data<AttemptDetail>(res);
  };
  const play = (
    attemptId: string,
    audioId: string,
    positionSeconds: number,
    finished = false,
    client = student,
  ) => client.put(`/attempts/${attemptId}/audio-plays/${audioId}`, { positionSeconds, finished });

  it('vị trí chỉ tăng, nghe hết thì không đổi lại được, đăng nhập nơi khác vẫn còn', async () => {
    const { examId, audioId } = await createListeningExam();
    const attempt = await start(examId);
    expect(attempt).toMatchObject({ singlePlayAudio: true, audioPlays: [] });

    expect((await play(attempt.id, audioId, 12.5)).status).toBe(200);
    const back = data<AttemptAudioPlayItem>(await play(attempt.id, audioId, 0));
    expect(back).toEqual({ audioId, positionSeconds: 12.5, finished: false });

    await play(attempt.id, audioId, 20, true);
    const reset = data<AttemptAudioPlayItem>(await play(attempt.id, audioId, 0, false));
    expect(reset).toEqual({ audioId, positionSeconds: 20, finished: true });

    const elsewhere = api(app, await login(app, studentEmail));
    const detail = data<AttemptDetail>(await elsewhere.get(`/attempts/${attempt.id}`));
    expect(detail.audioPlays).toEqual([{ audioId, positionSeconds: 20, finished: true }]);
  });

  it('hai yêu cầu đầu tiên tới cùng lúc: giữ vị trí xa nhất', async () => {
    const { examId, audioId } = await createListeningExam();
    const attempt = await start(examId);
    const results = await Promise.all([3, 9, 6].map((at) => play(attempt.id, audioId, at)));
    expect(results.map((res) => res.status)).toEqual([200, 200, 200]);
    const detail = data<AttemptDetail>(await student.get(`/attempts/${attempt.id}`));
    expect(detail.audioPlays).toEqual([{ audioId, positionSeconds: 9, finished: false }]);
  });

  it('từ chối bài của người khác, audio ngoài đề, vị trí âm, bài đã nộp', async () => {
    const { examId, audioId } = await createListeningExam();
    const attempt = await start(examId);

    const other = await play(attempt.id, audioId, 5, true, otherStudent);
    expect(other.status).toBe(404);
    expect(errorOf(other).code).toBe('ATTEMPT_NOT_FOUND');

    const unknown = await play(attempt.id, randomUUID(), 5);
    expect(unknown.status).toBe(404);
    expect(errorOf(unknown).code).toBe('ATTEMPT_AUDIO_NOT_FOUND');

    expect((await play(attempt.id, audioId, -1)).status).toBe(400);
    expect(await prisma.attemptAudioPlay.count({ where: { attemptId: attempt.id } })).toBe(0);

    await student.post(`/attempts/${attempt.id}/submit`);
    const late = await play(attempt.id, audioId, 5);
    expect(late.status).toBe(409);
    expect(errorOf(late).code).toBe('ATTEMPT_NOT_IN_PROGRESS');
  });

  it('hủy bài rồi làm lại: mọi audio về chưa nghe', async () => {
    const { examId, audioId } = await createListeningExam();
    const first = await start(examId);
    await play(first.id, audioId, 20, true);
    await student.post(`/attempts/${first.id}/cancel`);

    const second = await start(examId);
    expect(second.id).not.toBe(first.id);
    expect(second.audioPlays).toEqual([]);
  });

  it('luyện theo Part, đề chấm %, bộ luyện tập AI: không giới hạn lượt nghe', async () => {
    const full = await createListeningExam();
    const percent = await createListeningExam(ScoringScale.PERCENT);
    const practice = await createListeningExam(ScoringScale.PERCENT);
    await prisma.exam.update({
      where: { id: practice.examId },
      data: { kind: ExamKind.AI_PRACTICE, authorId: null, ownerStudentId: studentId },
    });

    const attempts = [
      [await start(full.examId, { mode: 'PART', sectionId: full.sectionId }), full.audioId],
      [await start(percent.examId), percent.audioId],
      [await start(practice.examId), practice.audioId],
    ] as const;
    for (const [attempt, audioId] of attempts) {
      expect(attempt.singlePlayAudio).toBe(false);
      const res = await play(attempt.id, audioId, 5, true);
      expect(res.status).toBe(404);
      expect(errorOf(res).code).toBe('ATTEMPT_AUDIO_NOT_FOUND');
    }
  });
});

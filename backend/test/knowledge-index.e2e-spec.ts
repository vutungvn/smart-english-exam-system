import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoleCode } from '../src/common/constants/roles.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { Difficulty, QuestionStatus, QuestionType, Skill } from '../src/generated/prisma/enums.js';
import { AiGateway } from '../src/infra/ai/ai-gateway.service.js';
import { PrismaService } from '../src/infra/prisma/prisma.service.js';
import { KnowledgeIndexService } from '../src/modules/knowledge/knowledge-index.service.js';
import { createTestApp, createUser } from './e2e/helpers.js';

describe('Kho kiến thức RAG (e2e, SPRINT-64)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let index: KnowledgeIndexService;
  let teacherId: string;
  let topicId: string;
  let questionId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    index = app.get(KnowledgeIndexService);
    teacherId = (await createUser(prisma, RoleCode.TEACHER)).id;
    topicId = (await prisma.topic.findFirstOrThrow({ where: { parts: { has: 5 } } })).id;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    questionId = await createQuestion('Sau "despite" là cụm danh từ, không dùng mệnh đề.');
    await index.sync();
  });

  async function createQuestion(
    explanation: string | null,
    overrides: Partial<Prisma.QuestionUncheckedCreateInput> = {},
  ): Promise<string> {
    const { id } = await prisma.question.create({
      data: {
        topicId,
        authorId: teacherId,
        type: QuestionType.SINGLE_CHOICE,
        skill: Skill.READING,
        part: 5,
        difficulty: Difficulty.EASY,
        status: QuestionStatus.ACTIVE,
        content: '------- the heavy rain, the event continued.',
        explanation,
        options: {
          create: ['Despite', 'Although', 'Because', 'However'].map((content, order) => ({
            label: 'ABCD'[order],
            content,
            isCorrect: order === 0,
            orderIndex: order,
          })),
        },
        ...overrides,
      },
      select: { id: true },
    });
    return id;
  }

  const chunkOf = (id: string) =>
    prisma.knowledgeChunk.findUnique({ where: { sourceKey: `question:${id}` } });

  it('tạo đoạn kèm vector 768 chiều cho câu có giải thích', async () => {
    const chunk = await chunkOf(questionId);
    expect(chunk).toMatchObject({ questionId, source: 'EXPLANATION', model: 'fake' });
    const [row] = await prisma.$queryRaw<{ dims: number }[]>`
      SELECT vector_dims(embedding) AS dims FROM knowledge_chunks WHERE id = ${chunk?.id}::uuid`;
    expect(row.dims).toBe(768);
  });

  it('bỏ qua câu chưa có giải thích, câu nháp và câu Speaking/Writing', async () => {
    const writingTopic = await prisma.topic.findFirstOrThrow({ where: { skill: Skill.WRITING } });
    const ids = await Promise.all([
      createQuestion(null),
      createQuestion('Câu nháp.', { status: QuestionStatus.DRAFT }),
      createQuestion('Bài viết.', {
        topicId: writingTopic.id,
        type: QuestionType.WRITTEN_RESPONSE,
        skill: Skill.WRITING,
        part: 3,
        options: undefined,
      }),
    ]);
    await expect(index.sync()).resolves.toEqual({ removed: 0, embedded: 0 });
    expect(await prisma.knowledgeChunk.count({ where: { questionId: { in: ids } } })).toBe(0);
  });

  it('câu ngừng dùng vẫn giữ trong kho', async () => {
    await prisma.question.update({
      where: { id: questionId },
      data: { status: QuestionStatus.INACTIVE },
    });
    await index.sync();
    expect(await chunkOf(questionId)).not.toBeNull();
  });

  it('lỗi giữa chừng thì giữ lô đã xong, lần sau chỉ làm phần còn thiếu', async () => {
    for (let i = 0; i < 25; i++) await createQuestion(`Giải thích số ${i}.`);
    const ai = app.get(AiGateway);
    const embed = ai.embed.bind(ai);
    // Lô đầu 20 đoạn thành công, lô sau hết lượt
    const spy = vi
      .spyOn(ai, 'embed')
      .mockImplementationOnce(embed)
      .mockRejectedValueOnce(new Error('hết lượt'));
    try {
      await expect(index.sync()).rejects.toThrow('hết lượt');
    } finally {
      spy.mockRestore();
    }
    await expect(index.sync()).resolves.toEqual({ removed: 0, embedded: 5 });
  });

  it('chạy lại khi không có gì đổi thì không tạo thêm vector', async () => {
    await expect(index.sync()).resolves.toEqual({ removed: 0, embedded: 0 });
  });

  it('sửa lời giải thích thì đoạn được thay bằng nội dung mới', async () => {
    await prisma.question.update({
      where: { id: questionId },
      data: { explanation: 'Nội dung đã sửa.' },
    });
    await expect(index.sync()).resolves.toEqual({ removed: 1, embedded: 1 });
    expect((await chunkOf(questionId))?.content).toContain('Nội dung đã sửa.');
  });

  it('xóa câu hỏi thì đoạn biến mất', async () => {
    await prisma.question.update({ where: { id: questionId }, data: { deletedAt: new Date() } });
    await index.sync();
    expect(await chunkOf(questionId)).toBeNull();
  });

  it('hai lượt chạy cùng lúc thì chỉ một lượt làm', async () => {
    await createQuestion('Câu mới.');
    const results = await Promise.all([index.sync(), index.sync()]);
    expect(results.filter((result) => result === null)).toHaveLength(1);
  });

  it('đoạn cùng chủ đề gần câu hỏi hơn đoạn khác chủ đề', async () => {
    const otherId = await createQuestion('Trạng từ bổ nghĩa cho động từ.');
    await index.sync();
    const [query] = await app
      .get(AiGateway)
      .embed({ kind: 'query', items: [{ text: 'despite cụm danh từ mệnh đề' }], userId: null });
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT question_id AS id FROM knowledge_chunks
      WHERE question_id IN (${questionId}::uuid, ${otherId}::uuid)
      ORDER BY embedding <=> ${JSON.stringify(query)}::vector`;
    expect(rows.map((row) => row.id)).toEqual([questionId, otherId]);
  });

  it('CSDL chặn đoạn giải thích không gắn câu hỏi', async () => {
    await expect(
      prisma.knowledgeChunk.updateMany({
        where: { sourceKey: `question:${questionId}` },
        data: { questionId: null },
      }),
    ).rejects.toThrow();
  });
});

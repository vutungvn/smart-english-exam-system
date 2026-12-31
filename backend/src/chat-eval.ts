// Chạy: npm run chat:eval -- <tệp .xlsx> → trợ giảng trả lời bộ câu hỏi đánh giá hai lần, có và không
// có tài liệu (RAG), rồi 4 câu hỏi về bài làm có sẵn (mỗi kỹ năng một câu); xuất bảng để chấm tay đưa
// vào báo cáo. Cần Postgres, Redis, ghi chú đã "Sẵn sàng". Tốn khoảng 64 lượt trong ngân sách AI, chạy
// chừng 5 phút vì phải giãn nhịp theo giới hạn mỗi phút của gói Free. Không ghi hội thoại vào CSDL.
import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { AppModule } from './app.module.js';
import { toTable, buildWorkbook, type ExportColumn } from './common/export/tabular-export.js';
import { AiFeature, Skill } from './generated/prisma/enums.js';
import { AiGateway } from './infra/ai/ai-gateway.service.js';
import { PrismaService } from './infra/prisma/prisma.service.js';
import { SystemSettingsService } from './infra/settings/system-settings.service.js';
import { ChatContextService } from './modules/ai-chat/chat-context.service.js';
import { CHAT_SYSTEM } from './modules/ai-chat/chat-prompt.js';
import { EVAL_QUESTIONS } from './modules/knowledge/knowledge-eval-questions.js';

/** Khoảng cách giữa hai lượt gọi: dưới 15 lượt/phút */
const CALL_INTERVAL_MS = 4500;

const SKILL_QUESTIONS: Record<Skill, string> = {
  LISTENING: 'Vì sao em sai câu này?',
  READING: 'Vì sao em sai câu này?',
  SPEAKING: 'Bài nói này cần sửa gì để được điểm cao hơn?',
  WRITING: 'Bài viết này sửa sao cho hay hơn?',
};

interface Answer {
  text: string;
  sources: string;
  seconds: number;
}

interface Conversation {
  id: string;
  attemptId: string | null;
  examQuestionId: string | null;
}

const outFile = process.argv[2];
if (!outFile) {
  console.error('Thiếu tên tệp: npm run chat:eval -- ket-qua.xlsx');
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
const prisma = app.get(PrismaService);
const ai = app.get(AiGateway);
const contexts = app.get(ChatContextService);
const { swGradingReservedPercent } = await app.get(SystemSettingsService).get('ai');
let nextCallAt = 0;

async function ask(
  studentId: string,
  conversation: Conversation,
  content: string,
  useDocuments: boolean,
): Promise<Answer> {
  const context = await contexts.build({
    studentId,
    conversation,
    message: { seq: 0, content },
    useDocuments,
  });
  await sleep(Math.max(0, nextCallAt - Date.now()));
  nextCallAt = Date.now() + CALL_INTERVAL_MS;
  const reservation = await ai.reserve({
    feature: AiFeature.CHAT,
    userId: null,
    budgetPercent: 100 - swGradingReservedPercent,
  });
  const startedAt = Date.now();
  try {
    const result = await ai.stream({
      feature: AiFeature.CHAT,
      userId: null,
      systemInstruction: CHAT_SYSTEM,
      messages: context.messages,
      attachments: context.attachments,
      signal: new AbortController().signal,
      onText: () => {},
      fake: () => 'Câu trả lời mẫu',
    });
    return {
      text: result.status === 'done' ? result.text : `${result.text}\n[CHƯA HOÀN CHỈNH]`,
      sources: context.sources.map((source) => source.title).join('\n'),
      seconds: (Date.now() - startedAt) / 1000,
    };
  } catch (error) {
    await reservation.release();
    return { text: `[LỖI] ${(error as Error).message}`, sources: '', seconds: 0 };
  }
}

const general = (): Conversation => ({ id: randomUUID(), attemptId: null, examQuestionId: null });
const { userId: studentId } = await prisma.student.findFirstOrThrow({ select: { userId: true } });

const compared = [];
for (const { question, expected } of EVAL_QUESTIONS) {
  const withDocuments = await ask(studentId, general(), question, true);
  const without = await ask(studentId, general(), question, false);
  compared.push({ question, offTopic: expected.length === 0, withDocuments, without });
  console.log(`${compared.length}/${EVAL_QUESTIONS.length} ${question}`);
}

const bySkill = [];
for (const skill of Object.values(Skill)) {
  const open = skill === Skill.SPEAKING || skill === Skill.WRITING;
  const answer = await prisma.attemptAnswer.findFirst({
    where: {
      attempt: { status: { in: ['SUBMITTED', 'GRADED'] } },
      examQuestion: { section: { skill } },
      ...(open
        ? {
            assessments: {
              some: {
                status: 'DONE',
                ...(skill === Skill.SPEAKING && {
                  AND: [{ transcript: { not: null } }, { transcript: { not: '' } }],
                }),
              },
            },
          }
        : { isCorrect: false }),
    },
    orderBy: { answeredAt: 'desc' },
    select: {
      attemptId: true,
      examQuestionId: true,
      attempt: { select: { studentId: true } },
      examQuestion: { select: { question: { select: { part: true, content: true } } } },
    },
  });
  if (!answer) {
    console.log(`Chưa có bài làm ${skill} phù hợp, bỏ qua`);
    continue;
  }
  const { attemptId, examQuestionId, attempt, examQuestion } = answer;
  const { part, content } = examQuestion.question;
  const question = SKILL_QUESTIONS[skill];
  const conversation = { id: randomUUID(), attemptId, examQuestionId };
  const result = await ask(attempt.studentId, conversation, question, true);
  bySkill.push({ skill, part, content, question, result });
  console.log(`${skill} Part ${part}`);
}

type Compared = (typeof compared)[number];
const score = (header: string): ExportColumn<Compared> => ({
  header,
  width: 14,
  value: () => null,
});
const comparison: ExportColumn<Compared>[] = [
  { header: 'Câu hỏi', width: 36, value: (row) => row.question },
  { header: 'Ngoài chủ đề', width: 12, value: (row) => (row.offTopic ? 'Có' : '') },
  { header: 'Có RAG', width: 70, value: (row) => row.withDocuments.text },
  { header: 'Nguồn', width: 34, value: (row) => row.withDocuments.sources },
  { header: 'Không RAG', width: 70, value: (row) => row.without.text },
  score('Điểm có RAG (0–2)'),
  score('Điểm không RAG (0–2)'),
  { header: 'Ghi chú', width: 30, value: () => null },
];
const skillColumns: ExportColumn<(typeof bySkill)[number]>[] = [
  { header: 'Kỹ năng', width: 14, value: (row) => `${row.skill} Part ${row.part}` },
  { header: 'Đề bài', width: 40, value: (row) => row.content },
  { header: 'Câu hỏi', width: 34, value: (row) => row.question },
  { header: 'Trả lời', width: 80, value: (row) => row.result.text },
  { header: 'Nguồn', width: 34, value: (row) => row.result.sources },
  { header: 'Điểm (0–2)', width: 12, value: () => null },
];
await writeFile(
  outFile,
  await buildWorkbook([
    toTable('So sánh RAG', comparison, compared),
    toTable('Hỏi về bài làm', skillColumns, bySkill),
  ]),
);

const average = (values: number[]) =>
  (values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)).toFixed(1);
const answers = compared.flatMap((row) => [row.withDocuments, row.without]);
console.log(`\nModel: ${ai.models.join(' → ')}`);
console.log(`Thời gian trả lời trung bình: ${average(answers.map((item) => item.seconds))} giây`);
console.log(
  `Có nguồn: ${compared.filter((row) => !row.offTopic && row.withDocuments.sources).length}` +
    `/${compared.filter((row) => !row.offTopic).length} câu trong chủ đề, ` +
    `${compared.filter((row) => row.offTopic && row.withDocuments.sources).length}` +
    `/${compared.filter((row) => row.offTopic).length} câu ngoài chủ đề`,
);
console.log(`Lỗi: ${answers.filter((item) => item.text.startsWith('[LỖI]')).length} lượt`);
console.log(`Đã ghi ${outFile}`);
await app.close();

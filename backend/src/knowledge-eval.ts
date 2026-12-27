// Chạy: npm run knowledge:eval → đo phần tìm ghi chú của chatbot trên bộ câu hỏi đánh giá, dùng để
// chọn MIN_SIMILARITY. Cần Postgres, Redis, ghi chú đã "Sẵn sàng"; tốn 30 lượt tạo vector mỗi lần.
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AiGateway } from './infra/ai/ai-gateway.service.js';
import { PrismaService } from './infra/prisma/prisma.service.js';
import { EVAL_QUESTIONS } from './modules/knowledge/knowledge-eval-questions.js';
import { KnowledgeSearchService } from './modules/knowledge/knowledge-search.service.js';

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
const prisma = app.get(PrismaService);
const search = app.get(KnowledgeSearchService);
const ai = app.get(AiGateway);

const seeds = await prisma.knowledgeNoteSeed.findMany({ where: { noteId: { not: null } } });
const codeOf = new Map(seeds.map((seed) => [seed.noteId, seed.code]));
const vectors = await ai.embed({
  kind: 'query',
  items: EVAL_QUESTIONS.map(({ question }) => ({ text: question })),
  userId: null,
});
const results = await Promise.all(
  EVAL_QUESTIONS.map(async ({ question, expected }, index) => ({
    question,
    expected,
    hits: (await search.nearest(vectors[index], null)).map((hit) => ({
      code: codeOf.get(hit.noteId) ?? '?',
      similarity: hit.similarity,
    })),
  })),
);

console.log(`Model: ${ai.embeddingModel}`);
for (const { question, expected, hits } of results) {
  const found =
    expected.length === 0 ? '–' : hits.some((h) => expected.includes(h.code)) ? '✓' : '✗';
  const list = hits.map((hit) => `${hit.code} ${hit.similarity.toFixed(3)}`).join(' · ');
  console.log(`${found} ${question} [${expected.join(', ') || 'ngoài chủ đề'}] → ${list}`);
}

const onTopic = results.filter(({ expected }) => expected.length > 0);
const offTopic = results.filter(({ expected }) => expected.length === 0);
console.log(`\nNgưỡng | Tìm đúng (${onTopic.length} câu) | Câu ngoài chủ đề không ra tài liệu`);
for (let step = 0; step <= 20; step++) {
  const threshold = 0.4 + step * 0.02;
  const correct = onTopic.filter(({ expected, hits }) =>
    hits.some((hit) => hit.similarity >= threshold && expected.includes(hit.code)),
  ).length;
  const rejected = offTopic.filter(({ hits }) =>
    hits.every((hit) => hit.similarity < threshold),
  ).length;
  const percent = Math.round((correct / onTopic.length) * 100);
  console.log(
    `${threshold.toFixed(2)} | ${correct} (${percent}%) | ${rejected}/${offTopic.length}`,
  );
}
console.log(`Ngưỡng đang dùng: ${search.minSimilarity}`);
await app.close();

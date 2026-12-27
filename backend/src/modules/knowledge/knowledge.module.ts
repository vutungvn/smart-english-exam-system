import { Module } from '@nestjs/common';
import { KnowledgeIndexService } from './knowledge-index.service.js';

// Kho kiến thức của chatbot (RAG, D28): giữ vector khớp với lời giải thích của câu hỏi
@Module({
  providers: [KnowledgeIndexService],
})
export class KnowledgeModule {}

import { Module } from '@nestjs/common';
import { AdminKnowledgeController } from './admin-knowledge.controller.js';
import { KnowledgeIndexService } from './knowledge-index.service.js';
import { KnowledgeNotesService } from './knowledge-notes.service.js';
import { KnowledgeSearchService } from './knowledge-search.service.js';

// Kho kiến thức của chatbot (RAG, D28): ghi chú do admin quản lý, vector của ghi chú và lời giải
// thích, tìm tài liệu theo quyền của học viên
@Module({
  controllers: [AdminKnowledgeController],
  providers: [KnowledgeIndexService, KnowledgeNotesService, KnowledgeSearchService],
  exports: [KnowledgeSearchService],
})
export class KnowledgeModule {}

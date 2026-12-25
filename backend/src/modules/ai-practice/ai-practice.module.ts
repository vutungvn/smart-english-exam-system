import { Module } from '@nestjs/common';
import { PaperCacheModule } from '../exams/paper-cache.module.js';
import { ProgressModule } from '../progress/progress.module.js';
import { AiPracticeController } from './ai-practice.controller.js';
import { PracticeSetsService } from './practice-sets.service.js';

// Học viên: gợi ý chủ đề cần luyện và bộ luyện tập theo điểm yếu (SPRINT-61), làm bằng luồng làm bài
@Module({
  imports: [ProgressModule, PaperCacheModule],
  controllers: [AiPracticeController],
  providers: [PracticeSetsService],
})
export class AiPracticeModule {}

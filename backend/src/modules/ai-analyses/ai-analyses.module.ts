import { Module } from '@nestjs/common';
import { ProgressModule } from '../progress/progress.module.js';
import { AiAnalysesController } from './ai-analyses.controller.js';
import { AiAnalysesService } from './ai-analyses.service.js';
import { AnalysisQueueService } from './analysis-queue.service.js';
import { AnalysisRunnerService } from './analysis-runner.service.js';

// Học viên: AI phân tích năng lực, chạy nền bằng hàng đợi riêng
@Module({
  imports: [ProgressModule],
  controllers: [AiAnalysesController],
  providers: [AiAnalysesService, AnalysisRunnerService, AnalysisQueueService],
})
export class AiAnalysesModule {}

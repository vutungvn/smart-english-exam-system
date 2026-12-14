import { Module } from '@nestjs/common';
import { AdminAiController } from './admin-ai.controller.js';
import { AdminAiService } from './admin-ai.service.js';

// Trang Thống kê AI (SPRINT-71): AiGateway, cấu hình, Redis, Prisma đều là module global
@Module({
  controllers: [AdminAiController],
  providers: [AdminAiService],
})
export class AdminAiModule {}

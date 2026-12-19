import { Module } from '@nestjs/common';
import { AbilityStatsService } from './ability-stats.service.js';
import { ProgressController } from './progress.controller.js';
import { ProgressService } from './progress.service.js';

// Học viên: tiến độ học tập (điểm theo thời gian, năng lực theo kỹ năng, Part, chủ đề yếu) và số liệu
// năng lực 90 ngày (SPRINT-60); AbilityStatsService export để AI phân tích năng lực dùng lại
@Module({
  controllers: [ProgressController],
  providers: [ProgressService, AbilityStatsService],
  exports: [AbilityStatsService],
})
export class ProgressModule {}

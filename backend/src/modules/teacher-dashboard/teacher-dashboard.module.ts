import { Module } from '@nestjs/common';
import { AssessmentsModule } from '../assessments/assessments.module.js';
import { TeacherDashboardController } from './teacher-dashboard.controller.js';
import { TeacherDashboardService } from './teacher-dashboard.service.js';

// Trang Tổng quan của giáo viên
@Module({
  imports: [AssessmentsModule],
  controllers: [TeacherDashboardController],
  providers: [TeacherDashboardService],
})
export class TeacherDashboardModule {}

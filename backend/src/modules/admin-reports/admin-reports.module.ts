import { Module } from '@nestjs/common';
import { AdminReportsExportService } from './admin-reports-export.service.js';
import { AdminReportsController } from './admin-reports.controller.js';
import { AiContentReportService } from './ai-content.service.js';
import { ContentUsageReportService } from './content-usage.service.js';
import { StudentActivityReportService } from './student-activity.service.js';

@Module({
  controllers: [AdminReportsController],
  providers: [
    StudentActivityReportService,
    ContentUsageReportService,
    AiContentReportService,
    AdminReportsExportService,
  ],
})
export class AdminReportsModule {}

import { Injectable } from '@nestjs/common';
import type { ExportFile } from '../../common/export/tabular-export.js';
import { AuditContext } from '../../infra/audit/audit-context.js';
import { resolveRange } from '../admin-dashboard/dashboard-range.js';
import { AiContentReportService } from './ai-content.service.js';
import { ContentUsageReportService } from './content-usage.service.js';
import type {
  ExportAiContentDto,
  ExportContentUsageDto,
  ExportStudentActivityDto,
} from './dto/report-query.dto.js';
import { aiContentFile, contentUsageFile, studentActivityFile } from './report-export.js';
import { assertExportSize } from './report-utils.js';
import { StudentActivityReportService } from './student-activity.service.js';

/**
 * Xuất báo cáo ra CSV/Excel, đồng bộ (D9): đúng bộ lọc đang xem trên màn hình, tối đa
 * EXPORT_MAX_ROWS dòng mỗi bảng. Mỗi lần xuất ghi nhật ký kiểm toán (report.export) kèm loại báo
 * cáo, định dạng, bộ lọc và số dòng
 */
@Injectable()
export class AdminReportsExportService {
  constructor(
    private readonly studentActivity: StudentActivityReportService,
    private readonly contentUsage: ContentUsageReportService,
    private readonly aiContent: AiContentReportService,
    private readonly audit: AuditContext,
  ) {}

  async studentActivityExport(dto: ExportStudentActivityDto): Promise<ExportFile> {
    const range = resolveRange(dto, new Date());
    assertExportSize(await this.studentActivity.count(dto, range));
    const [report, { rows }] = await Promise.all([
      this.studentActivity.report(dto),
      this.studentActivity.rows(dto, range),
    ]);
    this.record('student-activity', dto, { rows: rows.length });
    return studentActivityFile({ format: dto.format, report, rows, filter: dto });
  }

  async contentUsageExport(dto: ExportContentUsageDto): Promise<ExportFile> {
    const range = resolveRange(dto, new Date());
    const examFilter = { q: dto.q, scale: dto.scale, sort: dto.examSort };
    const questionFilter = { skill: dto.skill, part: dto.part, sort: dto.questionSort };
    // CSV chỉ có một bảng: bảng kia không cần tính
    const needExams = dto.format === 'xlsx' || dto.table === 'exams';
    const needQuestions = dto.format === 'xlsx' || dto.table === 'questions';

    const [examCount, questionCount] = await Promise.all([
      needExams ? this.contentUsage.countExams(examFilter, range) : 0,
      needQuestions ? this.contentUsage.countQuestions(questionFilter, range) : 0,
    ]);
    assertExportSize(Math.max(examCount, questionCount));

    const empty = { rows: [], total: 0 };
    const [report, exams, questions] = await Promise.all([
      this.contentUsage.report(dto),
      needExams ? this.contentUsage.examRows(examFilter, range) : empty,
      needQuestions ? this.contentUsage.questionRows(questionFilter, range) : empty,
    ]);
    this.record('content-usage', dto, {
      exams: exams.rows.length,
      questions: questions.rows.length,
    });
    return contentUsageFile({
      format: dto.format,
      table: dto.table,
      report,
      exams: exams.rows,
      questions: questions.rows,
    });
  }

  async aiContentExport(dto: ExportAiContentDto): Promise<ExportFile> {
    const report = await this.aiContent.report(dto);
    this.record('ai-content', dto, {
      rows: report.gradingByPart.length + report.explanationsByPart.length,
    });
    return aiContentFile({ format: dto.format, table: dto.table, report });
  }

  /** Xuất dữ liệu (có họ tên, email học viên) cũng để lại dấu vết: ai xuất, báo cáo nào, lọc gì */
  private record(report: string, dto: { format: string }, counts: Record<string, number>): void {
    // entity_id là UUID nên loại báo cáo ghi vào meta
    const { format, ...filters } = dto;
    this.audit.setMeta({ report, format, ...counts, filters: { ...filters } });
  }
}

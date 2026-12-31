import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import { Audit } from '../../common/decorators/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import {
  EXPORT_CONTENT_TYPES,
  EXPORT_MAX_ROWS,
  type ExportFile,
} from '../../common/export/tabular-export.js';
import { ApiEnvelope, ApiPaginatedEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { WithMeta } from '../../common/types/api-response.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import {
  DashboardRangeDto,
  DashboardTrendsQueryDto,
} from '../admin-dashboard/dto/dashboard-query.dto.js';
import { MAX_RANGE_DAYS } from '../admin-dashboard/dashboard-range.js';
import { AdminReportsExportService } from './admin-reports-export.service.js';
import {
  AiContentReport,
  ContentUsageReport,
  ExamUsageRow,
  QuestionUsageRow,
  StudentActivityReport,
  StudentActivityRow,
} from './admin-reports.types.js';
import { AiContentReportService } from './ai-content.service.js';
import { ContentUsageReportService } from './content-usage.service.js';
import {
  ExamUsageQueryDto,
  ExportAiContentDto,
  ExportContentUsageDto,
  ExportStudentActivityDto,
  QuestionUsageQueryDto,
  StudentActivityQueryDto,
} from './dto/report-query.dto.js';
import { StudentActivityReportService } from './student-activity.service.js';
import { Throttle } from '@nestjs/throttler';
import { API_THROTTLE } from '../../common/constants/throttle.js';

const BINARY = { schema: { type: 'string', format: 'binary' } } as const;
const INVALID_RANGE = {
  code: ErrorCode.BAD_REQUEST,
  message: 'Ngày bắt đầu phải trước hoặc trùng ngày kết thúc',
} as const;
const RANGE_NOTE = `Kỳ from/to theo giờ Việt Nam, mặc định 30 ngày gần nhất, tối đa ${MAX_RANGE_DAYS} ngày.`;

/** Route trả tệp .csv/.xlsx (xuất đồng bộ, D9) */
function ApiExportFile(summary: string, description: string) {
  return applyDecorators(
    HttpCode(HttpStatus.OK),
    Audit('report.export'),
    ApiOperation({
      summary,
      description: `${description} Tối đa ${EXPORT_MAX_ROWS} dòng mỗi bảng. Ghi nhật ký report.export.`,
    }),
    ApiProduces(EXPORT_CONTENT_TYPES.csv, EXPORT_CONTENT_TYPES.xlsx),
    ApiOkResponse({
      description: 'Tệp .csv hoặc .xlsx',
      content: { [EXPORT_CONTENT_TYPES.csv]: BINARY, [EXPORT_CONTENT_TYPES.xlsx]: BINARY },
    }),
    ApiErrors(INVALID_RANGE, ErrorCode.EXPORT_TOO_LARGE),
  );
}

function toStreamable(file: ExportFile): StreamableFile {
  return new StreamableFile(file.buffer, {
    type: file.contentType,
    disposition: `attachment; filename="${file.fileName}"`,
  });
}

/**
 * Báo cáo chi tiết cho admin (SPRINT-70, UC "Xem báo cáo hoạt động và mức độ sử dụng nội dung",
 * "Xuất báo cáo"). Số liệu tính trực tiếp từ DB mỗi lần xem, không lưu cache như dashboard
 */
@ApiTags('Admin Reports')
@ApiBearerAuth()
@Roles(RoleCode.ADMIN)
@RequirePermission(PermissionModule.REPORT, PermissionAction.VIEW)
@Controller('admin/reports')
export class AdminReportsController {
  constructor(
    private readonly studentActivity: StudentActivityReportService,
    private readonly contentUsage: ContentUsageReportService,
    private readonly aiContent: AiContentReportService,
    private readonly exports: AdminReportsExportService,
  ) {}

  // ---------------------------------------------------------------- Hoạt động học viên

  @Get('student-activity')
  @ApiOperation({
    summary: 'Hoạt động học viên: số liệu tổng và biểu đồ lượt nộp bài theo ngày/tuần',
    description: `Chỉ tính lượt đã nộp, theo thời điểm nộp. ${RANGE_NOTE}`,
  })
  @ApiEnvelope(StudentActivityReport)
  @ApiErrors(INVALID_RANGE)
  getStudentActivityReport(
    @Query() query: DashboardTrendsQueryDto,
  ): Promise<StudentActivityReport> {
    return this.studentActivity.report(query);
  }

  @Get('student-activity/students')
  @ApiOperation({
    summary: 'Hoạt động học viên: bảng từng học viên (lọc, sắp xếp, phân trang)',
    description: `Mặc định chỉ học viên có nộp bài trong kỳ. ${RANGE_NOTE}`,
  })
  @ApiPaginatedEnvelope(StudentActivityRow)
  @ApiErrors(INVALID_RANGE)
  listStudentActivity(
    @Query() query: StudentActivityQueryDto,
  ): Promise<WithMeta<StudentActivityRow[]>> {
    return this.studentActivity.list(query);
  }

  @Post('student-activity/export')
  @Throttle({ default: API_THROTTLE.heavy })
  @ApiExportFile(
    'Xuất báo cáo hoạt động học viên ra CSV hoặc Excel',
    'Excel: sheet Tóm tắt, Học viên, Theo ngày/tuần; CSV: bảng học viên.',
  )
  async exportStudentActivity(@Body() dto: ExportStudentActivityDto): Promise<StreamableFile> {
    return toStreamable(await this.exports.studentActivityExport(dto));
  }

  // ---------------------------------------------------------------- Sử dụng nội dung

  @Get('content-usage')
  @ApiOperation({
    summary: 'Mức độ sử dụng đề thi, câu hỏi: số liệu tổng, top đề, tỉ lệ đúng theo Part',
    description: RANGE_NOTE,
  })
  @ApiEnvelope(ContentUsageReport)
  @ApiErrors(INVALID_RANGE)
  getContentUsageReport(@Query() query: DashboardRangeDto): Promise<ContentUsageReport> {
    return this.contentUsage.report(query);
  }

  @Get('content-usage/exams')
  @ApiOperation({
    summary: 'Mức độ sử dụng: bảng đề thi',
    description: `Lượt bắt đầu trong kỳ, tính cả lượt hủy. ${RANGE_NOTE}`,
  })
  @ApiPaginatedEnvelope(ExamUsageRow)
  @ApiErrors(INVALID_RANGE)
  listExamUsage(@Query() query: ExamUsageQueryDto): Promise<WithMeta<ExamUsageRow[]>> {
    return this.contentUsage.listExams(query);
  }

  @Get('content-usage/questions')
  @ApiOperation({
    summary: 'Mức độ sử dụng: bảng câu hỏi có học viên trả lời trong kỳ',
    description: `Sắp xếp scorePercent:asc để thấy câu nhiều học viên sai nhất. ${RANGE_NOTE}`,
  })
  @ApiPaginatedEnvelope(QuestionUsageRow)
  @ApiErrors(INVALID_RANGE)
  listQuestionUsage(@Query() query: QuestionUsageQueryDto): Promise<WithMeta<QuestionUsageRow[]>> {
    return this.contentUsage.listQuestions(query);
  }

  @Post('content-usage/export')
  @Throttle({ default: API_THROTTLE.heavy })
  @ApiExportFile(
    'Xuất báo cáo mức độ sử dụng nội dung ra CSV hoặc Excel',
    'Excel: sheet Tóm tắt, Đề thi, Câu hỏi, Theo Part; CSV: bảng chọn ở table.',
  )
  async exportContentUsage(@Body() dto: ExportContentUsageDto): Promise<StreamableFile> {
    return toStreamable(await this.exports.contentUsageExport(dto));
  }

  // ---------------------------------------------------------------- Nội dung AI

  @Get('ai-content')
  @ApiOperation({
    summary: 'Hiệu quả nội dung AI: độ phủ giải thích, chất lượng chấm Speaking/Writing theo Part',
    description:
      'Chấm SW tính theo câu AI nhận chấm trong kỳ; độ lệch so với giáo viên chỉ dùng cặp chấm ' +
      `đối chiếu (giáo viên chưa thấy điểm AI). ${RANGE_NOTE}`,
  })
  @ApiEnvelope(AiContentReport)
  @ApiErrors(INVALID_RANGE)
  getAiContentReport(@Query() query: DashboardRangeDto): Promise<AiContentReport> {
    return this.aiContent.report(query);
  }

  @Post('ai-content/export')
  @Throttle({ default: API_THROTTLE.heavy })
  @ApiExportFile(
    'Xuất báo cáo nội dung AI ra CSV hoặc Excel',
    'Excel: sheet Tóm tắt, Chấm theo Part, Giải thích theo Part; CSV: bảng chọn ở table.',
  )
  async exportAiContent(@Body() dto: ExportAiContentDto): Promise<StreamableFile> {
    return toStreamable(await this.exports.aiContentExport(dto));
  }
}

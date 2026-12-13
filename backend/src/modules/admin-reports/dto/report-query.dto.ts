import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { EXPORT_FORMATS, type ExportFormat } from '../../../common/export/tabular-export.js';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { Trim } from '../../../common/transforms/trim.transform.js';
import { ScoringScale, Skill } from '../../../generated/prisma/enums.js';
import {
  DashboardRangeDto,
  DashboardTrendsQueryDto,
} from '../../admin-dashboard/dto/dashboard-query.dto.js';

// Kỳ báo cáo (from, to theo giờ Việt Nam, tối đa 366 ngày) và cách gom biểu đồ: dùng lại DTO của
// dashboard để mọi trang thống kê hiểu kỳ xem giống nhau

class ExportFormatDto {
  @ApiPropertyOptional({ enum: EXPORT_FORMATS, enumName: 'ExportFormat', default: 'xlsx' })
  @IsOptional()
  @IsIn(EXPORT_FORMATS, { message: `format thuộc: ${EXPORT_FORMATS.join(', ')}` })
  format: ExportFormat = 'xlsx';
}

// ---------------------------------------------------------------- Hoạt động học viên

export const STUDENT_ACTIVITIES = ['active', 'inactive', 'all'] as const;
export type StudentActivity = (typeof STUDENT_ACTIVITIES)[number];

export const STUDENT_ACTIVITY_SORTS = [
  'attempts:desc',
  'attempts:asc',
  'lastAttemptAt:desc',
  'lrAverage:desc',
  'studyMinutes:desc',
  'fullName:asc',
] as const;
export type StudentActivitySort = (typeof STUDENT_ACTIVITY_SORTS)[number];

/** Bộ lọc bảng học viên, dùng chung cho danh sách (query) và xuất tệp (body) */
export class StudentActivityFilterDto extends DashboardTrendsQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo họ tên hoặc email' })
  @IsOptional()
  @Trim()
  @IsString({ message: 'q phải là chuỗi' })
  @MaxLength(100, { message: 'Từ khóa tối đa 100 ký tự' })
  q?: string;

  @ApiPropertyOptional({
    enum: STUDENT_ACTIVITIES,
    enumName: 'StudentActivity',
    default: 'active',
    description: 'active: có nộp bài trong kỳ · inactive: không nộp bài nào · all: tất cả',
  })
  @IsOptional()
  @IsIn(STUDENT_ACTIVITIES, { message: `activity thuộc: ${STUDENT_ACTIVITIES.join(', ')}` })
  activity: StudentActivity = 'active';

  @ApiPropertyOptional({
    enum: STUDENT_ACTIVITY_SORTS,
    enumName: 'StudentActivitySort',
    default: 'attempts:desc',
  })
  @IsOptional()
  @IsIn(STUDENT_ACTIVITY_SORTS, { message: `sort thuộc: ${STUDENT_ACTIVITY_SORTS.join(', ')}` })
  sort: StudentActivitySort = 'attempts:desc';
}

// GET /admin/reports/student-activity/students
export class StudentActivityQueryDto extends IntersectionType(
  PaginationQueryDto,
  StudentActivityFilterDto,
) {}

// POST /admin/reports/student-activity/export
export class ExportStudentActivityDto extends IntersectionType(
  StudentActivityFilterDto,
  ExportFormatDto,
) {}

// ---------------------------------------------------------------- Sử dụng nội dung

export const EXAM_USAGE_SORTS = [
  'submitted:desc',
  'started:desc',
  'completionRate:asc',
  'averageScore:desc',
  'publishedAt:desc',
  'title:asc',
] as const;
export type ExamUsageSort = (typeof EXAM_USAGE_SORTS)[number];

export class ExamUsageFilterDto extends DashboardTrendsQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo tên đề' })
  @IsOptional()
  @Trim()
  @IsString({ message: 'q phải là chuỗi' })
  @MaxLength(100, { message: 'Từ khóa tối đa 100 ký tự' })
  q?: string;

  @ApiPropertyOptional({ enum: ScoringScale, enumName: 'ScoringScale' })
  @IsOptional()
  @IsEnum(ScoringScale, { message: 'scale không hợp lệ' })
  scale?: ScoringScale;

  @ApiPropertyOptional({
    enum: EXAM_USAGE_SORTS,
    enumName: 'ExamUsageSort',
    default: 'submitted:desc',
  })
  @IsOptional()
  @IsIn(EXAM_USAGE_SORTS, { message: `sort thuộc: ${EXAM_USAGE_SORTS.join(', ')}` })
  sort: ExamUsageSort = 'submitted:desc';
}

// GET /admin/reports/content-usage/exams
export class ExamUsageQueryDto extends IntersectionType(PaginationQueryDto, ExamUsageFilterDto) {}

export const QUESTION_USAGE_SORTS = [
  'answered:desc',
  'scorePercent:asc',
  'scorePercent:desc',
  'code:asc',
] as const;
export type QuestionUsageSort = (typeof QUESTION_USAGE_SORTS)[number];

export class QuestionUsageFilterDto extends DashboardTrendsQueryDto {
  @ApiPropertyOptional({ enum: Skill, enumName: 'Skill' })
  @IsOptional()
  @IsEnum(Skill, { message: 'skill không hợp lệ' })
  skill?: Skill;

  @ApiPropertyOptional({ minimum: 1, maximum: 7, description: 'Part trong kỹ năng' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'part phải là số nguyên' })
  @Min(1, { message: 'part từ 1 đến 7' })
  @Max(7, { message: 'part từ 1 đến 7' })
  part?: number;

  @ApiPropertyOptional({
    enum: QUESTION_USAGE_SORTS,
    enumName: 'QuestionUsageSort',
    default: 'answered:desc',
    description: 'scorePercent:asc: câu nhiều học viên sai nhất trước',
  })
  @IsOptional()
  @IsIn(QUESTION_USAGE_SORTS, { message: `sort thuộc: ${QUESTION_USAGE_SORTS.join(', ')}` })
  sort: QuestionUsageSort = 'answered:desc';
}

// GET /admin/reports/content-usage/questions
export class QuestionUsageQueryDto extends IntersectionType(
  PaginationQueryDto,
  QuestionUsageFilterDto,
) {}

export const CONTENT_USAGE_TABLES = ['exams', 'questions'] as const;
export type ContentUsageTable = (typeof CONTENT_USAGE_TABLES)[number];

// POST /admin/reports/content-usage/export: Excel gồm cả hai bảng, CSV chỉ bảng `table`
export class ExportContentUsageDto extends IntersectionType(DashboardRangeDto, ExportFormatDto) {
  @ApiPropertyOptional({
    enum: CONTENT_USAGE_TABLES,
    enumName: 'ContentUsageTable',
    default: 'exams',
    description: 'Bảng xuất ra CSV (Excel luôn gồm cả hai bảng)',
  })
  @IsOptional()
  @IsIn(CONTENT_USAGE_TABLES, { message: `table thuộc: ${CONTENT_USAGE_TABLES.join(', ')}` })
  table: ContentUsageTable = 'exams';

  @ApiPropertyOptional({ description: 'Bảng đề thi: tìm theo tên đề' })
  @IsOptional()
  @Trim()
  @IsString({ message: 'q phải là chuỗi' })
  @MaxLength(100, { message: 'Từ khóa tối đa 100 ký tự' })
  q?: string;

  @ApiPropertyOptional({ enum: ScoringScale, enumName: 'ScoringScale' })
  @IsOptional()
  @IsEnum(ScoringScale, { message: 'scale không hợp lệ' })
  scale?: ScoringScale;

  @ApiPropertyOptional({ enum: EXAM_USAGE_SORTS, enumName: 'ExamUsageSort' })
  @IsOptional()
  @IsIn(EXAM_USAGE_SORTS, { message: `examSort thuộc: ${EXAM_USAGE_SORTS.join(', ')}` })
  examSort: ExamUsageSort = 'submitted:desc';

  @ApiPropertyOptional({ enum: Skill, enumName: 'Skill', description: 'Bảng câu hỏi' })
  @IsOptional()
  @IsEnum(Skill, { message: 'skill không hợp lệ' })
  skill?: Skill;

  @ApiPropertyOptional({ minimum: 1, maximum: 7, description: 'Bảng câu hỏi' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'part phải là số nguyên' })
  @Min(1, { message: 'part từ 1 đến 7' })
  @Max(7, { message: 'part từ 1 đến 7' })
  part?: number;

  @ApiPropertyOptional({ enum: QUESTION_USAGE_SORTS, enumName: 'QuestionUsageSort' })
  @IsOptional()
  @IsIn(QUESTION_USAGE_SORTS, {
    message: `questionSort thuộc: ${QUESTION_USAGE_SORTS.join(', ')}`,
  })
  questionSort: QuestionUsageSort = 'answered:desc';
}

// ---------------------------------------------------------------- Nội dung AI

export const AI_CONTENT_TABLES = ['grading', 'explanations'] as const;
export type AiContentTable = (typeof AI_CONTENT_TABLES)[number];

// POST /admin/reports/ai-content/export
export class ExportAiContentDto extends IntersectionType(DashboardTrendsQueryDto, ExportFormatDto) {
  @ApiPropertyOptional({
    enum: AI_CONTENT_TABLES,
    enumName: 'AiContentTable',
    default: 'grading',
    description: 'Bảng xuất ra CSV (Excel luôn gồm cả hai bảng)',
  })
  @IsOptional()
  @IsIn(AI_CONTENT_TABLES, { message: `table thuộc: ${AI_CONTENT_TABLES.join(', ')}` })
  table: AiContentTable = 'grading';
}

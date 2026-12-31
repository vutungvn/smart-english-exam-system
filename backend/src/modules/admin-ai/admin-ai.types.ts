import { ApiProperty } from '@nestjs/swagger';
import { DashboardRangeInfo } from '../admin-dashboard/admin-dashboard.types.js';
import { DASHBOARD_GRANULARITIES } from '../admin-dashboard/dashboard-range.js';
import type { DashboardGranularity } from '../admin-dashboard/dashboard-range.js';
import { AI_ERROR_TYPES, AI_MODEL_ROLES } from './ai-usage-stats.js';
import type { AiErrorType, AiModelRole } from './ai-usage-stats.js';

// Khai báo class con trước class cha vì decorator của class cha tham chiếu tới chúng

export class AiUsageSummary {
  @ApiProperty({ description: 'Lượt gọi model, kể cả lần thử lại và model dự phòng', example: 320 })
  calls: number;

  @ApiProperty({ example: 300 })
  success: number;

  @ApiProperty({ description: 'Lỗi khi gọi (429, 5xx, quá thời gian chờ…)', example: 15 })
  failed: number;

  @ApiProperty({ description: 'Model trả kết quả sai cấu trúc', example: 5 })
  invalidOutput: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: '% lượt thành công, làm tròn 1 chữ số; null khi chưa có lượt nào',
    example: 93.8,
  })
  successRate: number | null;

  @ApiProperty({ example: 512000 })
  inputTokens: number;

  @ApiProperty({ description: 'Gồm cả token "suy nghĩ"', example: 96000 })
  outputTokens: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Độ trễ trung bình (ms) của lượt thành công',
    example: 2100,
  })
  avgLatencyMs: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: '95% lượt thành công nhanh hơn mức này (ms)',
    example: 4800,
  })
  p95LatencyMs: number | null;

  @ApiProperty({ description: 'Số học viên đã dùng AI trong kỳ', example: 42 })
  users: number;
}

export class AiExplanationCacheStats {
  @ApiProperty({ description: 'Lượt xem lấy lời giải thích có sẵn, không gọi AI', example: 120 })
  hits: number;

  @ApiProperty({ description: 'Lượt xem phải gọi AI', example: 40 })
  misses: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: '% lượt lấy từ cache, làm tròn 1 chữ số; null khi chưa có lượt nào',
    example: 75,
  })
  hitRate: number | null;
}

export class AiUsagePoint {
  @ApiProperty({ format: 'date', description: 'Ngày đầu mốc (giờ Việt Nam)' })
  bucket: string;

  @ApiProperty({ description: 'Lượt gọi cho giải thích đáp án' })
  explanation: number;

  @ApiProperty({ description: 'Lượt gọi cho chấm Speaking/Writing' })
  swGrading: number;

  @ApiProperty({ description: 'Lượt gọi cho phân tích năng lực' })
  analysis: number;

  @ApiProperty({ description: 'Lượt gọi để trợ giảng AI trả lời' })
  chat: number;

  @ApiProperty({
    description: 'Lượt gọi để tạo vector cho kho kiến thức, mỗi lượt gồm nhiều đoạn',
  })
  embedding: number;
}

export class AiModelUsage {
  @ApiProperty({ example: 'gemini-3.5-flash-lite' })
  model: string;

  @ApiProperty({
    enum: AI_MODEL_ROLES,
    enumName: 'AiModelRole',
    description: 'PRIMARY: model chính · FALLBACK: model dự phòng · OTHER: model không còn dùng',
  })
  role: AiModelRole;

  @ApiProperty()
  calls: number;

  @ApiProperty()
  success: number;
}

export class AiErrorCount {
  @ApiProperty({
    enum: AI_ERROR_TYPES,
    enumName: 'AiErrorType',
    description:
      'RATE_LIMITED: hết lượt Google (429) · SERVER_ERROR: máy chủ AI lỗi/quá tải (5xx) · ' +
      'TIMEOUT: quá thời gian chờ · NETWORK: mất kết nối · INVALID_OUTPUT: sai cấu trúc · OTHER: lỗi khác',
  })
  type: AiErrorType;

  @ApiProperty()
  count: number;
}

// GET /admin/ai/usage
export class AiUsageStats {
  @ApiProperty({ type: DashboardRangeInfo })
  range: DashboardRangeInfo;

  @ApiProperty({ enum: DASHBOARD_GRANULARITIES, enumName: 'DashboardGranularity' })
  granularity: DashboardGranularity;

  @ApiProperty({ format: 'date-time' })
  generatedAt: string;

  @ApiProperty({ description: 'true: chưa có GEMINI_API_KEY, kết quả AI là dữ liệu giả lập' })
  simulated: boolean;

  @ApiProperty({ type: AiUsageSummary })
  summary: AiUsageSummary;

  @ApiProperty({
    type: AiExplanationCacheStats,
    description: 'Giải thích đáp án: lời giải thích đã có thì dùng lại cho mọi học viên',
  })
  explanationCache: AiExplanationCacheStats;

  @ApiProperty({ type: [AiUsagePoint], description: 'Tăng dần, đủ mọi mốc trong kỳ' })
  points: AiUsagePoint[];

  @ApiProperty({ type: [AiModelUsage], description: 'Nhiều lượt nhất đứng trước' })
  models: AiModelUsage[];

  @ApiProperty({ type: [AiErrorCount], description: 'Đủ mọi loại lỗi, loại không có là 0' })
  errors: AiErrorCount[];
}

// GET /admin/ai/today
export class AiTodayStats {
  @ApiProperty({ description: 'Lượt đã dùng hôm nay (yêu cầu thành công)', example: 420 })
  used: number;

  @ApiProperty({ description: 'Tổng lượt AI mỗi ngày đang cấu hình', example: 1000 })
  budget: number;

  @ApiProperty({ example: 300 })
  explanationUsed: number;

  @ApiProperty({
    description:
      'Giải thích đáp án, phân tích năng lực và trợ giảng dừng khi tổng lượt đã dùng chạm mức này',
    example: 700,
  })
  explanationCap: number;

  @ApiProperty({ description: 'Lượt dùng cho phân tích năng lực', example: 15 })
  analysisUsed: number;

  @ApiProperty({ description: 'Số tin trợ giảng AI đã trả lời', example: 60 })
  chatUsed: number;

  @ApiProperty({ example: 120 })
  swGradingUsed: number;

  @ApiProperty({ description: 'Số lượt giữ riêng cho chấm Speaking/Writing', example: 300 })
  swGradingReserved: number;

  @ApiProperty({
    description: 'Số đoạn đã tạo vector cho kho kiến thức, hạn mức riêng nên không nằm trong used',
    example: 422,
  })
  embeddingUsed: number;

  @ApiProperty({ description: 'Số đoạn được tạo vector mỗi ngày', example: 900 })
  embeddingLimit: number;

  @ApiProperty({
    format: 'date-time',
    description: 'Lúc bộ đếm về 0: 0h giờ Thái Bình Dương (14h hoặc 15h giờ Việt Nam)',
  })
  resetAt: Date;

  @ApiProperty({ description: 'true: chưa có GEMINI_API_KEY, kết quả AI là dữ liệu giả lập' })
  simulated: boolean;
}

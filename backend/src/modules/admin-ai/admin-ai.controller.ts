import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { ApiEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import { DASHBOARD_CACHE_TTL_SECONDS, MAX_RANGE_DAYS } from '../admin-dashboard/dashboard-range.js';
import { DashboardTrendsQueryDto } from '../admin-dashboard/dto/dashboard-query.dto.js';
import { AdminAiService } from './admin-ai.service.js';
import { AiTodayStats, AiUsageStats } from './admin-ai.types.js';

const INVALID_RANGE = {
  code: ErrorCode.BAD_REQUEST,
  message: 'Ngày bắt đầu phải trước hoặc trùng ngày kết thúc',
} as const;

// Sửa hạn mức dùng PATCH /admin/settings/ai (quyền sửa cấu hình); trang Thống kê AI chỉ đọc ở đây
@ApiTags('Admin AI')
@ApiBearerAuth()
@Roles(RoleCode.ADMIN)
@Controller('admin/ai')
export class AdminAiController {
  constructor(private readonly adminAiService: AdminAiService) {}

  @Get('usage')
  @RequirePermission(PermissionModule.STATISTIC, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Thống kê lượt gọi AI theo kỳ',
    description:
      'Đếm mỗi lần gọi model (kể cả thử lại, model dự phòng); lấy từ cache không gọi model nên ' +
      `không tính. Ngày theo giờ Việt Nam, kỳ tối đa ${MAX_RANGE_DAYS} ngày. Số liệu lưu tạm ` +
      `${DASHBOARD_CACHE_TTL_SECONDS / 60} phút, POST /admin/dashboard/refresh xóa sớm.`,
  })
  @ApiEnvelope(AiUsageStats)
  @ApiErrors(INVALID_RANGE)
  getAiUsage(@Query() query: DashboardTrendsQueryDto): Promise<AiUsageStats> {
    return this.adminAiService.usage(query);
  }

  @Get('today')
  @RequirePermission(PermissionModule.STATISTIC, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Lượt AI đã dùng hôm nay so với hạn mức',
    description:
      'Đếm theo hạn mức: mỗi yêu cầu thành công một lượt, ngày theo giờ Thái Bình Dương như ' +
      'Gemini. Không lưu tạm.',
  })
  @ApiEnvelope(AiTodayStats)
  getAiToday(): Promise<AiTodayStats> {
    return this.adminAiService.today();
  }
}

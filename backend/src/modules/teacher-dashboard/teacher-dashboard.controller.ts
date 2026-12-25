import { Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { ApiEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { DASHBOARD_CACHE_TTL_SECONDS, MAX_RANGE_DAYS } from '../admin-dashboard/dashboard-range.js';
import { DashboardRangeDto } from '../admin-dashboard/dto/dashboard-query.dto.js';
import { MIN_WRONG_ANSWERS, TeacherDashboardService } from './teacher-dashboard.service.js';
import {
  TeacherDashboardOverview,
  TeacherDashboardRefreshResult,
} from './teacher-dashboard.types.js';

// Không gắn @RequirePermission: trang chủ giáo viên nào cũng vào được, Service bỏ trống (null) từng
// khối theo quyền xem đề thi, câu hỏi, bài cần chấm
@ApiTags('Teacher Dashboard')
@ApiBearerAuth()
@Roles(RoleCode.TEACHER)
@Controller('teacher/dashboard')
export class TeacherDashboardController {
  constructor(private readonly dashboard: TeacherDashboardService) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Tổng quan giáo viên: đề của tôi, kết quả học viên, câu hay sai, độ phủ ngân hàng',
    description:
      `Kỳ from/to theo giờ Việt Nam, mặc định 30 ngày, tối đa ${MAX_RANGE_DAYS} ngày. Lượt làm bài, ` +
      `kết quả, câu sai (từ ${MIN_WRONG_ANSWERS} lượt trả lời) tính trong kỳ và lưu tạm ` +
      `${DASHBOARD_CACHE_TTL_SECONDS / 60} phút; số đề, ngân hàng, câu chờ chấm là số hiện tại.`,
  })
  @ApiEnvelope(TeacherDashboardOverview)
  @ApiErrors({
    code: ErrorCode.BAD_REQUEST,
    message: 'Ngày bắt đầu phải trước hoặc trùng ngày kết thúc',
  })
  getTeacherOverview(
    @CurrentUser() user: AuthUser,
    @Query() query: DashboardRangeDto,
  ): Promise<TeacherDashboardOverview> {
    return this.dashboard.overview(user, query);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xóa số liệu đang lưu tạm của tôi để lần xem kế tiếp tính lại' })
  @ApiEnvelope(TeacherDashboardRefreshResult)
  refreshTeacherDashboard(@CurrentUser() user: AuthUser): Promise<TeacherDashboardRefreshResult> {
    return this.dashboard.refresh(user);
  }
}

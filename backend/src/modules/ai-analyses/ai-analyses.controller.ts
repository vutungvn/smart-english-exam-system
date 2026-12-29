import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UuidParam } from '../../common/pipes/uuid-param.pipe.js';
import { ApiEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import { AiAnalysisLatest, AiAnalysisRequest, AiAnalysisView } from './ai-analyses.types.js';
import { AiAnalysesService } from './ai-analyses.service.js';
import { Throttle } from '@nestjs/throttler';
import { API_THROTTLE } from '../../common/constants/throttle.js';

@ApiTags('AI Analyses')
@ApiBearerAuth()
@Roles(RoleCode.STUDENT)
@Controller('ai/analyses')
export class AiAnalysesController {
  constructor(private readonly analyses: AiAnalysesService) {}

  @Post()
  @Throttle({ default: API_THROTTLE.ai })
  @HttpCode(HttpStatus.ACCEPTED)
  @RequirePermission(PermissionModule.AI_ANALYSIS, PermissionAction.CREATE)
  @ApiOperation({
    summary: 'Yêu cầu AI phân tích năng lực',
    description:
      'Cần đủ dữ liệu (≥ 20 lượt câu trắc nghiệm hoặc ≥ 3 câu Speaking/Writing đã chấm trong 90 ' +
      'ngày). Đang có lượt chạy thì trả lượt đó. Số liệu không đổi so với lần AI phân tích gần nhất ' +
      'thì trả lại kết quả đó (reused = true, không tính lượt). Còn lại tạo lượt PENDING chạy nền: ' +
      'hỏi lại bằng GET /ai/analyses/{id} tới khi DONE. Lượt chỉ bị trừ khi AI trả kết quả; AI lỗi ' +
      'hoặc hệ thống hết lượt thì kết quả là lời khuyên theo quy tắc (source = RULE).',
  })
  @ApiEnvelope(AiAnalysisRequest, { status: HttpStatus.ACCEPTED })
  @ApiErrors(ErrorCode.ANALYSIS_NOT_ENOUGH_DATA, ErrorCode.AI_QUOTA_EXCEEDED)
  requestAnalysis(@CurrentUser() user: AuthUser): Promise<AiAnalysisRequest> {
    return this.analyses.request(user);
  }

  @Get('latest')
  @RequirePermission(PermissionModule.AI_ANALYSIS, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Lần phân tích năng lực mới nhất',
    description:
      'analysis = null khi chưa phân tích lần nào. statsChanged = true khi học viên đã làm thêm bài ' +
      'sau lần phân tích này. Kèm lượt phân tích bằng AI còn lại hôm nay.',
  })
  @ApiEnvelope(AiAnalysisLatest)
  getLatestAnalysis(@CurrentUser() user: AuthUser): Promise<AiAnalysisLatest> {
    return this.analyses.latest(user);
  }

  @Get(':id')
  @RequirePermission(PermissionModule.AI_ANALYSIS, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Một lượt phân tích năng lực (theo dõi trạng thái)',
    description: 'Chỉ lượt của chính học viên.',
  })
  @ApiEnvelope(AiAnalysisView)
  @ApiErrors(ErrorCode.ANALYSIS_NOT_FOUND)
  getAnalysis(
    @Param('id', UuidParam(ErrorCode.ANALYSIS_NOT_FOUND)) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<AiAnalysisView> {
    return this.analyses.findOne(id, user);
  }
}

import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ApiEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { ProgressSkillsQueryDto, ScoreTrendQueryDto } from './dto/progress-query.dto.js';
import { AbilityStatsService } from './ability-stats.service.js';
import { AbilityStats } from './ability-stats.types.js';
import { ProgressService } from './progress.service.js';
import { ProgressSkills, ScoreTrend } from './progress.types.js';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { PermissionAction } from '../../generated/prisma/enums.js';

@ApiTags('Progress')
@ApiBearerAuth()
@Roles(RoleCode.STUDENT)
@Controller('me/progress')
export class ProgressController {
  constructor(
    private readonly progress: ProgressService,
    private readonly abilityStats: AbilityStatsService,
  ) {}

  @Get('score-trend')
  @RequirePermission(PermissionModule.RESULT, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Điểm các bài đã nộp theo thời gian (biểu đồ)',
    description:
      'Cũ nhất trước. Mỗi điểm có scaledScore (TOEIC 10–990 hoặc %, null khi còn câu chờ AI chấm), ' +
      'choicePercent (% câu trắc nghiệm đúng, luôn có) và điểm từng kỹ năng; kèm targetScore của học viên.',
  })
  @ApiEnvelope(ScoreTrend)
  getScoreTrend(
    @Query() query: ScoreTrendQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ScoreTrend> {
    return this.progress.scoreTrend(query, user);
  }

  @Get('skills')
  @RequirePermission(PermissionModule.RESULT, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Năng lực theo kỹ năng, Part, chủ đề',
    description:
      'Trắc nghiệm (skills, parts, weakTopics): tính trên câu trắc nghiệm của các bài đã nộp (câu bỏ ' +
      'trống tính là sai). Chủ đề yếu: đã làm ≥ 5 câu và đúng dưới 80%, yếu nhất trước, tối đa 5 ' +
      'chủ đề. Speaking/Writing (openSkills, openParts): điểm chấm (giáo viên ưu tiên hơn AI) so với ' +
      'điểm tối đa; câu bỏ trống 0 điểm, câu còn chờ chấm chưa tính.',
  })
  @ApiEnvelope(ProgressSkills)
  getProgressSkills(
    @Query() query: ProgressSkillsQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ProgressSkills> {
    return this.progress.skills(query, user);
  }

  @Get('ability-stats')
  @RequirePermission(PermissionModule.RESULT, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Số liệu năng lực 90 ngày gần nhất (đầu vào của AI phân tích năng lực)',
    description:
      'Tính trên bài đã nộp trong 90 ngày. Trắc nghiệm: % đúng theo kỹ năng, Part, chủ đề, độ khó ' +
      '(bỏ trống tính sai); chủ đề yếu khi ≥ 5 lượt câu và đúng < 80%, mạnh khi ≥ 90%. ' +
      'Speaking/Writing: % điểm theo dạng câu và điểm tiêu chí 0–5 (giáo viên ưu tiên hơn AI); yếu ' +
      'khi ≥ 3 câu và < 60%, mạnh khi ≥ 80%. Xu hướng so 30 ngày gần nhất với 60 ngày trước đó. ' +
      'weaknesses: tối đa 5 điểm yếu ưu tiên. skills[].highSkip: bỏ trống ≥ 30% (làm không hết bài).',
  })
  @ApiEnvelope(AbilityStats)
  getAbilityStats(@CurrentUser() user: AuthUser): Promise<AbilityStats> {
    return this.abilityStats.forStudent(user.id);
  }
}

import { Body, Controller, Delete, Get, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UuidParam } from '../../common/pipes/uuid-param.pipe.js';
import { ApiEnvelope, ApiPaginatedEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { WithMeta } from '../../common/types/api-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import { CreatePracticeSetDto, PracticeSetQueryDto } from './dto/practice-set.dto.js';
import {
  PracticeRecommendations,
  PracticeSetCreated,
  PracticeSetDiscarded,
  PracticeSetItem,
} from './practice-sets.types.js';
import { PracticeSetsService } from './practice-sets.service.js';

const IN_PROGRESS_EXAMPLE = {
  code: ErrorCode.PRACTICE_SET_IN_PROGRESS,
  details: { practiceSetId: '5b1e…', attemptId: '9c2d…' },
};

@ApiTags('AI Practice')
@ApiBearerAuth()
@Roles(RoleCode.STUDENT)
@Controller('ai')
export class AiPracticeController {
  constructor(private readonly practiceSets: PracticeSetsService) {}

  @Get('recommendations')
  @RequirePermission(PermissionModule.AI_PRACTICE, PermissionAction.CREATE)
  @ApiOperation({
    summary: 'Gợi ý chủ đề cần luyện và dữ liệu cho trang tạo bộ luyện tập',
    description:
      'Gợi ý (cũng là lộ trình đơn giản) là các chủ đề Listening/Reading yếu theo số liệu năng lực 90 ' +
      'ngày, kèm số câu chưa làm; mọi chủ đề có câu để tự chọn; lời khuyên từ lần phân tích gần ' +
      'nhất; số bộ còn tạo được hôm nay và bộ đang làm dở (nếu có). Không gọi AI.',
  })
  @ApiEnvelope(PracticeRecommendations)
  getRecommendations(@CurrentUser() user: AuthUser): Promise<PracticeRecommendations> {
    return this.practiceSets.recommendations(user);
  }

  @Post('practice-sets')
  @RequirePermission(PermissionModule.AI_PRACTICE, PermissionAction.CREATE)
  @ApiOperation({
    summary: 'Tạo bộ luyện tập theo chủ đề và bắt đầu làm bài',
    description:
      'Chọn 1–3 chủ đề Listening/Reading, 10/20/30 câu. Lấy câu đang dùng (nhóm câu lấy nguyên ' +
      'nhóm, không vượt số câu), ưu tiên câu chưa làm, rồi câu sai/bỏ trống, rồi câu đúng làm lâu ' +
      'nhất; độ khó theo mức yếu. Không đếm giờ, tính điểm %. Trả kèm bài làm vừa bắt đầu. Mỗi học ' +
      'viên một bộ làm dở, tối đa 10 bộ mới mỗi ngày (giờ Việt Nam). Làm lại bộ cũ: ' +
      'POST /exams/{id}/attempts (mode FULL).',
  })
  @ApiEnvelope(PracticeSetCreated, { status: HttpStatus.CREATED })
  @ApiErrors(
    {
      code: ErrorCode.VALIDATION_ERROR,
      details: [{ field: 'topicIds', message: 'Chỉ chọn được chủ đề Listening hoặc Reading' }],
    },
    {
      code: ErrorCode.PRACTICE_SET_NOT_ENOUGH_QUESTIONS,
      details: { available: 3, minimum: 5 },
    },
    IN_PROGRESS_EXAMPLE,
    {
      code: ErrorCode.PRACTICE_SET_DAILY_LIMIT,
      details: { limit: 10, resetAt: '2026-12-24T17:00:00.000Z' },
    },
  )
  createPracticeSet(
    @Body() dto: CreatePracticeSetDto,
    @CurrentUser() user: AuthUser,
  ): Promise<PracticeSetCreated> {
    return this.practiceSets.create(dto, user);
  }

  @Get('practice-sets')
  @RequirePermission(PermissionModule.AI_PRACTICE, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Bộ luyện tập của tôi',
    description: 'Mới nhất trước, kèm trạng thái, số lần đã nộp và kết quả lần gần nhất.',
  })
  @ApiPaginatedEnvelope(PracticeSetItem)
  listPracticeSets(
    @Query() query: PracticeSetQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<WithMeta<PracticeSetItem[]>> {
    return this.practiceSets.list(query, user);
  }

  @Delete('practice-sets/:id')
  @RequirePermission(PermissionModule.AI_PRACTICE, PermissionAction.DELETE)
  @ApiOperation({
    summary: 'Bỏ bộ luyện tập đang làm dở',
    description:
      'Hủy bài đang làm (câu đã trả lời không tính vào số liệu). Bộ chưa nộp lần nào thì bị xóa; ' +
      'bộ đã nộp trước đó thì giữ bộ và kết quả cũ. Bỏ bộ không trả lại lượt tạo bộ trong ngày.',
  })
  @ApiEnvelope(PracticeSetDiscarded)
  @ApiErrors(ErrorCode.PRACTICE_SET_NOT_FOUND, {
    code: ErrorCode.ATTEMPT_NOT_IN_PROGRESS,
    message: 'Bộ luyện tập này không có bài đang làm dở',
  })
  discardPracticeSet(
    @Param('id', UuidParam(ErrorCode.PRACTICE_SET_NOT_FOUND)) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<PracticeSetDiscarded> {
    return this.practiceSets.discard(id, user);
  }
}

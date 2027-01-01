import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { RoleCode } from '../../common/constants/roles.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UuidParam } from '../../common/pipes/uuid-param.pipe.js';
import {
  ApiEnvelope,
  ApiListEnvelope,
  ApiNullEnvelope,
  ApiPaginatedEnvelope,
} from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { ApiErrorExample } from '../../common/swagger/api-errors.decorator.js';
import type { WithMeta } from '../../common/types/api-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import type { InMemoryFile } from '../../common/types/in-memory-file.js';
import { AttemptReviewService } from './attempt-review.service.js';
import {
  AttemptAudioPlayItem,
  AttemptDetail,
  AttemptHistoryItem,
  AttemptResult,
  AttemptReview,
  InProgressAttempt,
  SaveAnswerResult,
  SaveRecordingResult,
  SyncAnswersResult,
} from './attempts.types.js';
import { AttemptsService } from './attempts.service.js';
import {
  AttemptHistoryQueryDto,
  SaveAnswerDto,
  SaveAudioPlayDto,
  StartAttemptDto,
  SyncAnswersDto,
} from './dto/attempt.dto.js';
import { RECORDING_MAX_BYTES } from './recording-rules.js';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import { Throttle } from '@nestjs/throttler';
import { API_THROTTLE } from '../../common/constants/throttle.js';

const attemptId = () => UuidParam(ErrorCode.ATTEMPT_NOT_FOUND);
const ANSWER_RULE: ApiErrorExample = {
  code: ErrorCode.VALIDATION_ERROR,
  details: [{ field: 'selectedOptionId', message: 'Phương án không thuộc câu hỏi này' }],
};

@ApiTags('Attempts')
@ApiBearerAuth()
@Roles(RoleCode.STUDENT)
@Controller()
export class AttemptsController {
  constructor(
    private readonly attempts: AttemptsService,
    private readonly reviews: AttemptReviewService,
  ) {}

  @Post('exams/:id/attempts')
  @RequirePermission(PermissionModule.ATTEMPT, PermissionAction.CREATE)
  @ApiOperation({
    summary: 'Bắt đầu làm bài',
    description:
      'FULL: làm cả đề, expiresAt = bây giờ + thời gian của đề. PART: luyện một Part (gửi sectionId), ' +
      'không đếm giờ. Đang có bài dở cùng kiểu thì trả lại bài đó (200, resumed = true); khác kiểu thì ' +
      '409 ATTEMPT_IN_PROGRESS kèm attemptId. Giới hạn số lượt chỉ tính lượt làm cả đề chưa hủy.',
  })
  @ApiEnvelope(AttemptDetail, { status: HttpStatus.CREATED, description: 'Tạo lượt mới' })
  @ApiEnvelope(AttemptDetail, { description: 'Làm tiếp bài đang dở (resumed = true)' })
  @ApiErrors(
    ErrorCode.EXAM_NOT_FOUND,
    ErrorCode.EXAM_SECTION_NOT_FOUND,
    ErrorCode.ATTEMPT_PART_PRACTICE_DISABLED,
    ErrorCode.ATTEMPT_LIMIT_REACHED,
    ErrorCode.VOICE_CONSENT_REQUIRED,
    {
      code: ErrorCode.ATTEMPT_IN_PROGRESS,
      details: { attemptId: '7d3c…', mode: 'PART', sectionId: '1a2b…' },
    },
    {
      code: ErrorCode.VALIDATION_ERROR,
      details: [{ field: 'sectionId', message: 'Chọn Part muốn luyện' }],
    },
  )
  async startAttempt(
    @Param('id', UuidParam(ErrorCode.EXAM_NOT_FOUND)) examId: string,
    @Body() dto: StartAttemptDto,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AttemptDetail> {
    const detail = await this.attempts.start(examId, dto, user);
    // Làm tiếp bài dở: không tạo gì mới nên trả 200 thay vì 201
    if (detail.resumed) res.status(HttpStatus.OK);
    return detail;
  }

  @Get('me/attempts/in-progress')
  @RequirePermission(PermissionModule.ATTEMPT, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Các bài đang làm dở của tôi (mục "Làm tiếp")' })
  @ApiListEnvelope(InProgressAttempt)
  listInProgressAttempts(@CurrentUser() user: AuthUser): Promise<InProgressAttempt[]> {
    return this.attempts.listInProgress(user);
  }

  @Get('me/attempts')
  @RequirePermission(PermissionModule.RESULT, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Lịch sử làm bài của tôi (chỉ bài đã nộp)',
    description:
      'Mới nhất trước. Lọc theo đề (examId) và kiểu làm (FULL cả đề / PART luyện một Part). ' +
      'Mỗi dòng có kết quả chấm, thời gian làm và cờ autoSubmitted (hệ thống tự nộp khi hết giờ).',
  })
  @ApiPaginatedEnvelope(AttemptHistoryItem)
  listAttemptHistory(
    @Query() query: AttemptHistoryQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<WithMeta<AttemptHistoryItem[]>> {
    return this.reviews.history(query, user);
  }

  @Get('attempts/:id/review')
  @RequirePermission(PermissionModule.RESULT, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Xem lại bài đã nộp: đáp án, giải thích từng câu',
    description:
      'Có ngay sau khi nộp. Mỗi câu có kết quả (CORRECT, WRONG, SKIPPED; PENDING: câu Speaking/' +
      'Writing chờ AI chấm), lựa chọn hoặc bài viết của học viên, đáp án đúng (isCorrect), giải ' +
      'thích, câu trả lời mẫu; nhóm Listening có lời thoại. Nội dung câu theo bản hiện tại trong ' +
      'ngân hàng câu hỏi. Bài quá hạn chưa kịp tự nộp thì được nộp luôn.',
  })
  @ApiEnvelope(AttemptReview)
  @ApiErrors(ErrorCode.ATTEMPT_NOT_FOUND, ErrorCode.ATTEMPT_NOT_SUBMITTED, {
    code: ErrorCode.ATTEMPT_NOT_SUBMITTED,
    message: 'Bài làm đã hủy, không có kết quả để xem lại',
  })
  getAttemptReview(
    @Param('id', attemptId()) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<AttemptReview> {
    return this.reviews.review(id, user);
  }

  // Không gắn quyền: trang làm bài (attempt) và trang kết quả (result) cùng gọi, chỉ cần là chủ bài
  @Get('attempts/:id')
  @ApiOperation({
    summary: 'Tải / khôi phục bài làm',
    description:
      'Đề (không đáp án, câu trả lời mẫu, lời thoại), các câu đã trả lời, thời gian còn lại tính ở server.',
  })
  @ApiEnvelope(AttemptDetail)
  @ApiErrors(ErrorCode.ATTEMPT_NOT_FOUND)
  getAttempt(
    @Param('id', attemptId()) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<AttemptDetail> {
    return this.attempts.detail(id, user);
  }

  @Put('attempts/:id/answers/:examQuestionId')
  @RequirePermission(PermissionModule.ATTEMPT, PermissionAction.UPDATE)
  @ApiOperation({
    summary: 'Tự động lưu một câu trả lời (idempotent)',
    description:
      'Không gửi trường = giữ nguyên, null = xóa. Chỉ nhận khi bài đang làm và chưa quá hạn nộp 15 giây. ' +
      'Server đã có bản mới hơn (answeredAt) thì giữ bản đó (applied = false). Trả kèm thời gian còn lại.',
  })
  @ApiEnvelope(SaveAnswerResult)
  @ApiErrors(
    ANSWER_RULE,
    ErrorCode.ATTEMPT_NOT_FOUND,
    ErrorCode.ATTEMPT_QUESTION_NOT_FOUND,
    ErrorCode.ATTEMPT_NOT_IN_PROGRESS,
    ErrorCode.ATTEMPT_EXPIRED,
  )
  saveAnswer(
    @Param('id', attemptId()) id: string,
    @Param('examQuestionId', UuidParam(ErrorCode.ATTEMPT_QUESTION_NOT_FOUND))
    examQuestionId: string,
    @Body() dto: SaveAnswerDto,
    @CurrentUser() user: AuthUser,
  ): Promise<SaveAnswerResult> {
    return this.attempts.saveAnswer(id, examQuestionId, dto, user);
  }

  @Put('attempts/:id/answers/:examQuestionId/audio')
  @Throttle({ default: API_THROTTLE.upload })
  @RequirePermission(PermissionModule.ATTEMPT, PermissionAction.UPDATE)
  @ApiOperation({
    summary: 'Tải lên bài nói của một câu Speaking',
    description:
      'multipart, trường file: WebM/Opus, Ogg, MP4/AAC… do MediaRecorder ghi, tối đa 10 MB. Server ' +
      'chuẩn hóa về MP3 mono 16 kHz; dài hơn thời gian trả lời của câu (cộng 3 giây) thì từ chối. ' +
      'Gửi lại thì ghi đè bài cũ. Nhận tới 2 phút sau hạn nộp (tải lên lại sau khi mất mạng).',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary', description: 'Bài nói đã ghi âm' } },
    },
  })
  // Giữ tệp trong bộ nhớ; quá 10 MB thì multer dừng đọc và trả 413
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: RECORDING_MAX_BYTES, files: 1 } }))
  @ApiEnvelope(SaveRecordingResult)
  @ApiErrors(
    {
      code: ErrorCode.VALIDATION_ERROR,
      details: [{ field: 'file', message: 'Chưa có tệp bài nói' }],
    },
    ErrorCode.ATTEMPT_RECORDING_INVALID,
    ErrorCode.ATTEMPT_RECORDING_TOO_LONG,
    ErrorCode.PAYLOAD_TOO_LARGE,
    ErrorCode.ATTEMPT_NOT_FOUND,
    ErrorCode.ATTEMPT_QUESTION_NOT_FOUND,
    ErrorCode.ATTEMPT_NOT_IN_PROGRESS,
    ErrorCode.ATTEMPT_EXPIRED,
    ErrorCode.STORAGE_UNAVAILABLE,
  )
  saveRecording(
    @Param('id', attemptId()) id: string,
    @Param('examQuestionId', UuidParam(ErrorCode.ATTEMPT_QUESTION_NOT_FOUND))
    examQuestionId: string,
    @UploadedFile() file: InMemoryFile | undefined,
    @CurrentUser() user: AuthUser,
  ): Promise<SaveRecordingResult> {
    return this.attempts.saveRecording(id, examQuestionId, file, user);
  }

  @Put('attempts/:id/audio-plays/:audioId')
  @RequirePermission(PermissionModule.ATTEMPT, PermissionAction.UPDATE)
  @ApiOperation({
    summary: 'Lưu vị trí đã nghe của một audio Listening (đề full test)',
    description:
      'Chỉ dùng khi singlePlayAudio = true. audioId là examQuestionId (audio của câu) hoặc id nhóm câu. ' +
      'Vị trí chỉ tăng; trả về vị trí xa nhất đã lưu (có thể lớn hơn vị trí gửi lên khi đã nghe ở tab khác).',
  })
  @ApiEnvelope(AttemptAudioPlayItem)
  @ApiErrors(
    {
      code: ErrorCode.VALIDATION_ERROR,
      details: [{ field: 'positionSeconds', message: 'positionSeconds không được âm' }],
    },
    ErrorCode.ATTEMPT_NOT_FOUND,
    ErrorCode.ATTEMPT_AUDIO_NOT_FOUND,
    ErrorCode.ATTEMPT_NOT_IN_PROGRESS,
    ErrorCode.ATTEMPT_EXPIRED,
  )
  saveAudioPlay(
    @Param('id', attemptId()) id: string,
    @Param('audioId', UuidParam(ErrorCode.ATTEMPT_AUDIO_NOT_FOUND)) audioId: string,
    @Body() dto: SaveAudioPlayDto,
    @CurrentUser() user: AuthUser,
  ): Promise<AttemptAudioPlayItem> {
    return this.attempts.saveAudioPlay(id, audioId, dto, user);
  }

  @Patch('attempts/:id/answers')
  @RequirePermission(PermissionModule.ATTEMPT, PermissionAction.UPDATE)
  @ApiOperation({
    summary: 'Đồng bộ lô câu trả lời sau khi mất mạng',
    description:
      'Nhận tới 2 phút sau hạn nộp; câu trả lời có answeredAt sau hạn nộp bị bỏ qua. Một câu sai ' +
      'thì không ghi câu nào (lỗi chỉ rõ answers[i].field).',
  })
  @ApiEnvelope(SyncAnswersResult)
  @ApiErrors(
    {
      code: ErrorCode.VALIDATION_ERROR,
      details: [
        { field: 'answers[3].selectedOptionId', message: 'Phương án không thuộc câu hỏi này' },
      ],
    },
    ErrorCode.ATTEMPT_NOT_FOUND,
    ErrorCode.ATTEMPT_NOT_IN_PROGRESS,
    ErrorCode.ATTEMPT_EXPIRED,
  )
  syncAnswers(
    @Param('id', attemptId()) id: string,
    @Body() dto: SyncAnswersDto,
    @CurrentUser() user: AuthUser,
  ): Promise<SyncAnswersResult> {
    return this.attempts.syncAnswers(id, dto, user);
  }

  @Post('attempts/:id/submit')
  @RequirePermission(PermissionModule.ATTEMPT, PermissionAction.UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Nộp bài và chấm phần trắc nghiệm',
    description:
      'Chấm ngay câu trắc nghiệm (đề TOEIC LR làm cả đề quy đổi 10–990, đề luyện tập và luyện theo Part ' +
      'tính %). Đề có câu Speaking/Writing: trạng thái SUBMITTED, scaledScore null chờ AI chấm. Nộp lại ' +
      'bài đã nộp (hoặc đã được tự nộp khi hết giờ) trả về kết quả cũ, không chấm lại.',
  })
  @ApiEnvelope(AttemptResult)
  @ApiErrors(ErrorCode.ATTEMPT_NOT_FOUND, {
    code: ErrorCode.ATTEMPT_NOT_IN_PROGRESS,
    message: 'Bài làm đã hủy, không nộp được',
  })
  submitAttempt(
    @Param('id', attemptId()) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<AttemptResult> {
    return this.attempts.submit(id, user);
  }

  @Post('attempts/:id/cancel')
  @RequirePermission(PermissionModule.ATTEMPT, PermissionAction.UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Hủy bài đang làm để làm lại',
    description:
      'Lượt đã hủy không tính vào giới hạn số lượt; câu trả lời của lượt đó được giữ lại.',
  })
  @ApiNullEnvelope()
  @ApiErrors(ErrorCode.ATTEMPT_NOT_FOUND, ErrorCode.ATTEMPT_NOT_IN_PROGRESS)
  cancelAttempt(
    @Param('id', attemptId()) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    return this.attempts.cancel(id, user);
  }
}

import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.js';
import { AllowPendingApproval } from '../../common/decorators/allow-pending-approval.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { ApiListEnvelope } from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import type { InMemoryFile } from '../../common/types/in-memory-file.js';
import { ResubmitApplicationDto } from './dto/resubmit-application.dto.js';
import { TeacherApplicationsService } from './teacher-applications.service.js';
import { MyTeacherApplication } from './teacher-applications.types.js';
import { CREDENTIAL_LIMITS, CREDENTIALS_FIELD } from './teacher-credentials.js';
import { Throttle } from '@nestjs/throttler';
import { API_THROTTLE } from '../../common/constants/throttle.js';

@ApiTags('Teacher Applications')
@ApiBearerAuth()
@Roles(RoleCode.TEACHER)
@Controller('teacher/applications')
export class TeacherApplicationsController {
  constructor(private readonly applications: TeacherApplicationsService) {}

  @Get()
  @AllowPendingApproval()
  @ApiOperation({
    summary: 'Hồ sơ duyệt giáo viên của tôi',
    description:
      'Các lần gửi hồ sơ, mới nhất trước; phần tử đầu là trạng thái hiện tại. Gọi được bằng phiên ' +
      'hạn chế của giáo viên chưa được duyệt. Tệp minh chứng kèm URL có chữ ký, hạn khoảng 30 phút.',
  })
  @ApiListEnvelope(MyTeacherApplication)
  listMyApplications(@CurrentUser() user: AuthUser): Promise<MyTeacherApplication[]> {
    return this.applications.listMine(user.id);
  }

  @Post()
  @Throttle({ default: API_THROTTLE.heavy })
  @AllowPendingApproval()
  // Giữ tệp trong bộ nhớ; quá số tệp thì multer trả 400, tệp quá 5 MB thì trả 413
  @UseInterceptors(
    FilesInterceptor(CREDENTIALS_FIELD, CREDENTIAL_LIMITS.maxFiles, {
      limits: { fileSize: CREDENTIAL_LIMITS.maxBytes, files: CREDENTIAL_LIMITS.maxFiles },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiExtraModels(ResubmitApplicationDto)
  @ApiBody({
    schema: {
      allOf: [
        { $ref: getSchemaPath(ResubmitApplicationDto) },
        {
          type: 'object',
          properties: {
            [CREDENTIALS_FIELD]: {
              type: 'array',
              maxItems: CREDENTIAL_LIMITS.maxFiles,
              items: { type: 'string', format: 'binary' },
              description: 'Tệp minh chứng mới (không bắt buộc): PDF, JPG, PNG, mỗi tệp 5 MB',
            },
          },
        },
      ],
    },
  })
  @ApiOperation({
    summary: 'Gửi lại hồ sơ sau khi bị từ chối',
    description:
      'Chỉ khi lần gửi gần nhất bị từ chối. Tạo lần gửi mới chờ duyệt, báo admin; trả về toàn bộ ' +
      'các lần gửi (mới nhất trước). Gọi được bằng phiên hạn chế.',
  })
  @ApiListEnvelope(MyTeacherApplication, { status: HttpStatus.CREATED })
  @ApiErrors(
    ErrorCode.VALIDATION_ERROR,
    ErrorCode.TEACHER_APPLICATION_PENDING_EXISTS,
    ErrorCode.TEACHER_APPLICATION_NOT_RESUBMITTABLE,
    ErrorCode.PAYLOAD_TOO_LARGE,
    ErrorCode.STORAGE_UNAVAILABLE,
  )
  resubmitApplication(
    @CurrentUser() user: AuthUser,
    @Body() dto: ResubmitApplicationDto,
    @UploadedFiles() files: InMemoryFile[] | undefined,
  ): Promise<MyTeacherApplication[]> {
    return this.applications.resubmit(user.id, dto, files ?? []);
  }
}

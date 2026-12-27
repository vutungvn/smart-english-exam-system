import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import { Audit } from '../../common/decorators/audit.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { UuidParam } from '../../common/pipes/uuid-param.pipe.js';
import {
  ApiEnvelope,
  ApiNullEnvelope,
  ApiPaginatedEnvelope,
} from '../../common/swagger/api-envelope.decorator.js';
import { ApiErrors } from '../../common/swagger/api-errors.decorator.js';
import type { WithMeta } from '../../common/types/api-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import {
  CreateKnowledgeNoteDto,
  KnowledgeNoteQueryDto,
  SearchKnowledgeDto,
  UpdateKnowledgeNoteDto,
} from './dto/knowledge-note.dto.js';
import { KnowledgeNotesService } from './knowledge-notes.service.js';
import {
  KnowledgeNoteDetail,
  KnowledgeNoteItem,
  KnowledgeSearchResult,
  KnowledgeStats,
} from './knowledge-notes.types.js';

const NoteId = UuidParam(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND);
const INVALID_NOTE = {
  code: ErrorCode.VALIDATION_ERROR,
  details: [{ field: 'title', message: 'Đã có ghi chú với tiêu đề này' }],
};

@ApiTags('Admin Knowledge')
@ApiBearerAuth()
@Roles(RoleCode.ADMIN)
@Controller('admin/knowledge')
export class AdminKnowledgeController {
  constructor(private readonly notes: KnowledgeNotesService) {}

  @Get('stats')
  @RequirePermission(PermissionModule.KNOWLEDGE, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Số ghi chú theo trạng thái, số lời giải thích trong kho' })
  @ApiEnvelope(KnowledgeStats)
  getKnowledgeStats(): Promise<KnowledgeStats> {
    return this.notes.stats();
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionModule.KNOWLEDGE, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Thử tìm ghi chú theo câu hỏi',
    description:
      'Chỉ tìm trong ghi chú đang sẵn sàng, trả cả đoạn dưới ngưỡng. Mỗi lần tốn một lượt tạo ' +
      'vector, không gọi AI trả lời.',
  })
  @ApiEnvelope(KnowledgeSearchResult)
  @ApiErrors(ErrorCode.AI_UNAVAILABLE)
  searchKnowledge(
    @CurrentUser() user: AuthUser,
    @Body() dto: SearchKnowledgeDto,
  ): Promise<KnowledgeSearchResult> {
    return this.notes.trySearch(user.id, dto.question);
  }

  @Get('notes')
  @RequirePermission(PermissionModule.KNOWLEDGE, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Danh sách ghi chú, mới sửa trước' })
  @ApiPaginatedEnvelope(KnowledgeNoteItem)
  listKnowledgeNotes(
    @Query() query: KnowledgeNoteQueryDto,
  ): Promise<WithMeta<KnowledgeNoteItem[]>> {
    return this.notes.list(query);
  }

  @Get('notes/:id')
  @RequirePermission(PermissionModule.KNOWLEDGE, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Chi tiết ghi chú kèm nội dung' })
  @ApiEnvelope(KnowledgeNoteDetail)
  @ApiErrors(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND)
  getKnowledgeNote(@Param('id', NoteId) id: string): Promise<KnowledgeNoteDetail> {
    return this.notes.get(id);
  }

  @Post('notes')
  @RequirePermission(PermissionModule.KNOWLEDGE, PermissionAction.CREATE)
  @Audit('knowledge_note.create')
  @ApiOperation({
    summary: 'Thêm ghi chú',
    description: 'Tiêu đề không trùng (không phân biệt hoa thường). Chatbot dùng được sau 1 phút.',
  })
  @ApiEnvelope(KnowledgeNoteDetail, { status: HttpStatus.CREATED })
  @ApiErrors(INVALID_NOTE)
  createKnowledgeNote(@Body() dto: CreateKnowledgeNoteDto): Promise<KnowledgeNoteDetail> {
    return this.notes.create(dto);
  }

  @Patch('notes/:id')
  @RequirePermission(PermissionModule.KNOWLEDGE, PermissionAction.UPDATE)
  @Audit('knowledge_note.update')
  @ApiOperation({
    summary: 'Sửa, bật/tắt ghi chú',
    description:
      'Đổi tiêu đề, nội dung hoặc bật/tắt thì bản cũ ngừng dùng ngay, bản mới chờ tạo vector.',
  })
  @ApiEnvelope(KnowledgeNoteDetail)
  @ApiErrors(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND, ErrorCode.VERSION_CONFLICT, INVALID_NOTE)
  updateKnowledgeNote(
    @Param('id', NoteId) id: string,
    @Body() dto: UpdateKnowledgeNoteDto,
  ): Promise<KnowledgeNoteDetail> {
    return this.notes.update(id, dto);
  }

  @Post('notes/:id/retry')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionModule.KNOWLEDGE, PermissionAction.UPDATE)
  @ApiOperation({ summary: 'Thử tạo vector lại cho ghi chú đang lỗi' })
  @ApiEnvelope(KnowledgeNoteDetail)
  @ApiErrors(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND)
  retryKnowledgeNote(@Param('id', NoteId) id: string): Promise<KnowledgeNoteDetail> {
    return this.notes.retry(id);
  }

  @Delete('notes/:id')
  @RequirePermission(PermissionModule.KNOWLEDGE, PermissionAction.DELETE)
  @Audit('knowledge_note.delete')
  @ApiOperation({ summary: 'Xóa ghi chú', description: 'Không khôi phục được.' })
  @ApiNullEnvelope()
  @ApiErrors(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND)
  deleteKnowledgeNote(@Param('id', NoteId) id: string): Promise<void> {
    return this.notes.remove(id);
  }
}

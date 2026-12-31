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
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermission } from '../../common/decorators/require-permission.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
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
  ChatConversationDetail,
  ChatConversationItem,
  ChatExchange,
  ChatMessageItem,
  ChatMessagePage,
  ChatNoteSource,
  ChatStatus,
} from './ai-chat.types.js';
import { ChatConversationsService } from './chat-conversations.service.js';
import { ChatLockService } from './chat-lock.service.js';
import { ChatRepliesService } from './chat-replies.service.js';
import { ChatSourcesService } from './chat-sources.service.js';
import {
  ChatMessagesQueryDto,
  OpenChatConversationDto,
  RenameChatConversationDto,
  SendChatMessageDto,
} from './dto/ai-chat.dto.js';
import { Throttle } from '@nestjs/throttler';
import { API_THROTTLE } from '../../common/constants/throttle.js';

const ConversationId = () => Param('id', UuidParam(ErrorCode.CHAT_CONVERSATION_NOT_FOUND));
const MessageId = () => Param('messageId', UuidParam(ErrorCode.CHAT_MESSAGE_NOT_FOUND));
const LOCKS = [ErrorCode.CHAT_LOCKED_BY_EXAM, ErrorCode.CHAT_LOCKED_BY_PRACTICE] as const;

// Câu trả lời tới dần qua Socket.IO namespace /chat: "chat:start", "chat:delta", "chat:end"
// (xem ChatEvents); các route này để gửi tin, dừng, thử lại, xem lịch sử
@ApiTags('AI Chat')
@ApiBearerAuth()
@Roles(RoleCode.STUDENT)
@Controller('ai/chat')
export class AiChatController {
  constructor(
    private readonly conversations: ChatConversationsService,
    private readonly replies: ChatRepliesService,
    private readonly sources: ChatSourcesService,
    private readonly locks: ChatLockService,
  ) {}

  @Get('status')
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Trạng thái trợ giảng: có đang khóa vì thi, số tin còn lại hôm nay' })
  @ApiEnvelope(ChatStatus)
  getChatStatus(@CurrentUser() user: AuthUser): Promise<ChatStatus> {
    return this.conversations.status(user);
  }

  @Post('conversations')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.CREATE)
  @ApiOperation({
    summary: 'Mở hội thoại',
    description:
      'Có attemptId và examQuestionId: hỏi về một câu của bài đã nộp, mở lại thì vào tiếp hội thoại ' +
      'cũ của câu đó. Bỏ trống: hỏi chung, dùng lại hội thoại chưa có tin nào nếu còn.',
  })
  @ApiEnvelope(ChatConversationDetail)
  @ApiErrors(
    ErrorCode.ATTEMPT_NOT_FOUND,
    ErrorCode.ATTEMPT_NOT_SUBMITTED,
    ErrorCode.ATTEMPT_QUESTION_NOT_FOUND,
    ...LOCKS,
  )
  openChatConversation(
    @Body() dto: OpenChatConversationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ChatConversationDetail> {
    return this.conversations.open(dto, user);
  }

  @Get('conversations')
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Hội thoại của tôi, mới nhất trước',
    description: 'Không gồm hội thoại chưa có tin nào.',
  })
  @ApiPaginatedEnvelope(ChatConversationItem)
  @ApiErrors(ErrorCode.CHAT_LOCKED_BY_EXAM)
  listChatConversations(
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<WithMeta<ChatConversationItem[]>> {
    return this.conversations.list(query, user);
  }

  @Get('conversations/:id')
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Thông tin một hội thoại' })
  @ApiEnvelope(ChatConversationDetail)
  @ApiErrors(ErrorCode.CHAT_CONVERSATION_NOT_FOUND, ...LOCKS)
  getChatConversation(
    @ConversationId() id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ChatConversationDetail> {
    return this.conversations.detail(id, user);
  }

  @Patch('conversations/:id')
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.UPDATE)
  @ApiOperation({ summary: 'Đổi tên hội thoại' })
  @ApiEnvelope(ChatConversationItem)
  @ApiErrors(ErrorCode.CHAT_CONVERSATION_NOT_FOUND, ...LOCKS)
  renameChatConversation(
    @ConversationId() id: string,
    @Body() dto: RenameChatConversationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ChatConversationItem> {
    return this.conversations.rename(id, dto.title, user);
  }

  @Delete('conversations/:id')
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.DELETE)
  @ApiOperation({
    summary: 'Xóa hẳn hội thoại và mọi tin nhắn',
    description: 'Đang trả lời thì ngừng rồi xóa. Lượt đã dùng không trả lại.',
  })
  @ApiNullEnvelope()
  @ApiErrors(ErrorCode.CHAT_CONVERSATION_NOT_FOUND, ...LOCKS)
  async deleteChatConversation(
    @ConversationId() id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<null> {
    await this.conversations.remove(id, user);
    return null;
  }

  @Get('conversations/:id/messages')
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Tin nhắn của hội thoại, cũ trước mới sau',
    description: 'Mặc định là các tin mới nhất; cuộn lên thì gọi tiếp với before = seq nhỏ nhất.',
  })
  @ApiEnvelope(ChatMessagePage)
  @ApiErrors(ErrorCode.CHAT_CONVERSATION_NOT_FOUND, ...LOCKS)
  listChatMessages(
    @ConversationId() id: string,
    @Query() query: ChatMessagesQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ChatMessagePage> {
    return this.conversations.messages(id, query, user);
  }

  @Post('conversations/:id/messages')
  @Throttle({ default: API_THROTTLE.ai })
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.CREATE)
  @ApiOperation({
    summary: 'Gửi tin cho trợ giảng, tính 1 lượt',
    description:
      'Trả về ngay hai tin (câu trả lời ở trạng thái STREAMING); chữ tới qua Socket.IO /chat, hoặc ' +
      'xem lại bằng danh sách tin nhắn. Mỗi học viên chỉ có một câu trả lời đang chạy. AI lỗi khi ' +
      'chưa có chữ thì trả lại lượt.',
  })
  @ApiEnvelope(ChatExchange, { status: HttpStatus.CREATED })
  @ApiErrors(
    ErrorCode.CHAT_CONVERSATION_NOT_FOUND,
    ...LOCKS,
    ErrorCode.CHAT_REPLY_IN_PROGRESS,
    ErrorCode.AI_QUOTA_EXCEEDED,
    ErrorCode.AI_UNAVAILABLE,
  )
  sendChatMessage(
    @ConversationId() id: string,
    @Body() dto: SendChatMessageDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ChatExchange> {
    return this.replies.send(id, dto, user);
  }

  @Post('conversations/:id/messages/:messageId/stop')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.CREATE)
  @ApiOperation({ summary: 'Dừng câu đang trả lời, giữ phần đã có (vẫn tính lượt)' })
  @ApiEnvelope(ChatMessageItem)
  @ApiErrors(ErrorCode.CHAT_CONVERSATION_NOT_FOUND, ErrorCode.CHAT_MESSAGE_NOT_FOUND, ...LOCKS)
  stopChatReply(
    @ConversationId() id: string,
    @MessageId() messageId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ChatMessageItem> {
    return this.replies.stop(id, messageId, user);
  }

  @Post('conversations/:id/messages/:messageId/retry')
  @Throttle({ default: API_THROTTLE.ai })
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.CREATE)
  @ApiOperation({
    summary: 'Thử lại câu trả lời bị lỗi (FAILED) gần nhất, tính 1 lượt',
    description: 'Ghi vào chính câu trả lời đó, không tạo thêm tin.',
  })
  @ApiEnvelope(ChatExchange)
  @ApiErrors(
    ErrorCode.CHAT_CONVERSATION_NOT_FOUND,
    ErrorCode.CHAT_MESSAGE_NOT_FOUND,
    ErrorCode.CHAT_MESSAGE_NOT_RETRYABLE,
    ...LOCKS,
    ErrorCode.CHAT_REPLY_IN_PROGRESS,
    ErrorCode.AI_QUOTA_EXCEEDED,
    ErrorCode.AI_UNAVAILABLE,
  )
  retryChatReply(
    @ConversationId() id: string,
    @MessageId() messageId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ChatExchange> {
    return this.replies.retry(id, messageId, user);
  }

  @Get('sources/notes/:noteId')
  @RequirePermission(PermissionModule.AI_CHAT, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Nội dung ghi chú khi bấm vào nguồn tham khảo' })
  @ApiEnvelope(ChatNoteSource)
  @ApiErrors(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND, ErrorCode.CHAT_LOCKED_BY_EXAM)
  async getChatNoteSource(
    @Param('noteId', UuidParam(ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND)) noteId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ChatNoteSource> {
    await this.locks.assertUnlocked(user.id, null);
    return this.sources.note(noteId);
  }
}

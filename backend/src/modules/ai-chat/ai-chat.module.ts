import { Module } from '@nestjs/common';
import { TokenModule } from '../auth/token.module.js';
import { KnowledgeModule } from '../knowledge/knowledge.module.js';
import { AiChatController } from './ai-chat.controller.js';
import { ChatContextService } from './chat-context.service.js';
import { ChatConversationsService } from './chat-conversations.service.js';
import { ChatLiveReplies } from './chat-live-replies.js';
import { ChatLockService } from './chat-lock.service.js';
import { ChatPapersService } from './chat-papers.service.js';
import { ChatRepliesService } from './chat-replies.service.js';
import { ChatSourcesService } from './chat-sources.service.js';
import { ChatGateway } from './chat.gateway.js';

// Trợ giảng AI (SPRINT-64): hội thoại chung hoặc gắn với một câu đã nộp, trả lời từng đoạn qua
// Socket.IO /chat, có tài liệu tham khảo từ kho kiến thức
@Module({
  imports: [TokenModule, KnowledgeModule],
  controllers: [AiChatController],
  providers: [
    ChatConversationsService,
    ChatRepliesService,
    ChatContextService,
    ChatSourcesService,
    ChatPapersService,
    ChatLockService,
    ChatLiveReplies,
    ChatGateway,
  ],
  exports: [ChatContextService],
})
export class AiChatModule {}

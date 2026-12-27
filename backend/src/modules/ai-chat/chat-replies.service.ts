import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AiFeature, ChatMessageStatus, ChatRole } from '../../generated/prisma/enums.js';
import { AiGateway } from '../../infra/ai/ai-gateway.service.js';
import type { AiReservation, AiStreamResult } from '../../infra/ai/ai.types.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { SystemSettingsService } from '../../infra/settings/system-settings.service.js';
import type { ChatExchange, ChatMessageItem, StoredSource } from './ai-chat.types.js';
import { ChatContextService } from './chat-context.service.js';
import {
  ChatConversationsService,
  messageSelect,
  type ConversationRow,
  type MessageRow,
} from './chat-conversations.service.js';
import { ChatLiveReplies, LiveReply } from './chat-live-replies.js';
import { ChatLockService } from './chat-lock.service.js';
import { CHAT_SYSTEM, fakeReply, titleFromMessage } from './chat-prompt.js';
import { ChatGateway } from './chat.gateway.js';
import type { SendChatMessageDto } from './dto/ai-chat.dto.js';

/** Nhịp lưu nội dung tạm và kiểm tra khóa khi đang trả lời */
const HEARTBEAT_MS = 3000;

interface Exchange {
  message: MessageRow;
  reply: MessageRow;
}

/**
 * Trả lời từng đoạn. Request gửi tin chỉ lưu hai tin rồi trả về ngay; câu trả lời chạy nền nên tải lại
 * trang hay mất mạng không làm mất. Lượt được giữ trước khi lưu tin và trả lại nếu AI không ra chữ nào
 */
@Injectable()
export class ChatRepliesService implements OnModuleDestroy {
  private readonly logger = new Logger(ChatRepliesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiGateway,
    private readonly settings: SystemSettingsService,
    private readonly conversations: ChatConversationsService,
    private readonly context: ChatContextService,
    private readonly locks: ChatLockService,
    private readonly live: ChatLiveReplies,
    private readonly gateway: ChatGateway,
  ) {}

  /** Tắt máy chủ: lưu phần đã có, trả lại lượt cho câu chưa có chữ trước khi đóng kết nối CSDL */
  async onModuleDestroy(): Promise<void> {
    await this.live.abortAll('SHUTDOWN');
  }

  async send(id: string, dto: SendChatMessageDto, user: AuthUser): Promise<ChatExchange> {
    const conversation = await this.conversations.owned(id, user);
    // Trình duyệt gửi lại (mạng chập chờn, bấm hai lần): trả đúng tin đã lưu, không tính thêm lượt
    const existing = await this.findByClientId(this.prisma, id, dto.clientId);
    if (existing) return this.toExchange(existing, user.id);

    const reservation = await this.reserve(user.id);
    let created: Exchange & { isNew: boolean };
    try {
      created = await this.prisma.$transaction(async (tx) => {
        await this.lockStudent(tx, user.id);
        const duplicate = await this.findByClientId(tx, id, dto.clientId);
        if (duplicate) return { ...duplicate, isNew: false };
        await this.assertIdle(tx, user.id);

        const { count } = await tx.chatConversation.updateMany({
          where: { id },
          data: { lastMessageAt: new Date() },
        });
        if (count === 0) throw new AppException(ErrorCode.CHAT_CONVERSATION_NOT_FOUND);
        await tx.chatConversation.updateMany({
          where: { id, title: null },
          data: { title: titleFromMessage(dto.content) },
        });
        const message = await tx.chatMessage.create({
          data: {
            conversationId: id,
            role: ChatRole.USER,
            content: dto.content,
            clientId: dto.clientId,
          },
          select: messageSelect,
        });
        const reply = await tx.chatMessage.create({
          data: {
            conversationId: id,
            role: ChatRole.ASSISTANT,
            status: ChatMessageStatus.STREAMING,
            content: '',
            replyToId: message.id,
          },
          select: messageSelect,
        });
        return { message, reply, isNew: true };
      });
    } catch (error) {
      await reservation.release();
      throw error;
    }
    if (!created.isNew) {
      await reservation.release();
      return this.toExchange(created, user.id);
    }
    return this.start(conversation, created, reservation, user.id);
  }

  /** Thử lại câu trả lời lỗi: ghi đè lên chính tin đó nên không sinh tin trùng, tính một lượt mới */
  async retry(id: string, messageId: string, user: AuthUser): Promise<ChatExchange> {
    const conversation = await this.conversations.owned(id, user);
    await this.reply(id, messageId);

    const reservation = await this.reserve(user.id);
    let exchange: Exchange;
    try {
      exchange = await this.prisma.$transaction(async (tx) => {
        await this.lockStudent(tx, user.id);
        await this.assertIdle(tx, user.id);
        const reply = await tx.chatMessage.findFirst({
          where: { conversationId: id },
          orderBy: { seq: 'desc' },
          select: { ...messageSelect, replyTo: { select: messageSelect } },
        });
        // Chỉ câu cuối: trả lời lại câu ở giữa sẽ không khớp với các tin phía sau
        if (
          reply?.id !== messageId ||
          reply.status !== ChatMessageStatus.FAILED ||
          !reply.replyTo
        ) {
          throw new AppException(ErrorCode.CHAT_MESSAGE_NOT_RETRYABLE);
        }
        const updated = await tx.chatMessage.update({
          where: { id: messageId },
          data: { status: ChatMessageStatus.STREAMING, sources: [], model: null },
          select: messageSelect,
        });
        return { message: reply.replyTo, reply: updated };
      });
    } catch (error) {
      await reservation.release();
      throw error;
    }
    return this.start(conversation, exchange, reservation, user.id);
  }

  /** Dừng câu đang trả lời, giữ phần đã có. Đã xong rồi thì trả nguyên câu trả lời */
  async stop(id: string, messageId: string, user: AuthUser): Promise<ChatMessageItem> {
    await this.conversations.owned(id, user);
    await this.reply(id, messageId);
    const live = this.live.get(messageId);
    if (live) await live.abort('STOP');
    else {
      // Không chạy ở tiến trình này: đổi trạng thái, tiến trình kia thấy ở nhịp lưu kế tiếp rồi ngừng
      await this.prisma.chatMessage.updateMany({
        where: { id: messageId, status: ChatMessageStatus.STREAMING },
        data: { status: ChatMessageStatus.STOPPED },
      });
    }
    const [item] = await this.conversations.toMessages([await this.reply(id, messageId)], user.id);
    return item;
  }

  private async reserve(studentId: string): Promise<AiReservation> {
    const { chatDailyLimit, swGradingReservedPercent } = await this.settings.get('ai');
    return this.ai.reserve({
      feature: AiFeature.CHAT,
      userId: studentId,
      userDailyLimit: chatDailyLimit,
      // Phần giữ riêng cho chấm Speaking/Writing thì trợ giảng không được dùng
      budgetPercent: 100 - swGradingReservedPercent,
    });
  }

  /** Các lần gửi của cùng học viên xếp hàng tại đây; không chặn việc bắt đầu, nộp bài */
  private async lockStudent(tx: Prisma.TransactionClient, studentId: string): Promise<void> {
    await tx.$queryRaw`
      SELECT user_id FROM students WHERE user_id = ${studentId}::uuid FOR NO KEY UPDATE`;
  }

  private async assertIdle(tx: Prisma.TransactionClient, studentId: string): Promise<void> {
    await this.conversations.closeStaleReplies(tx, studentId);
    const running = await tx.chatMessage.findFirst({
      where: { conversation: { studentId }, status: ChatMessageStatus.STREAMING },
      select: { id: true },
    });
    if (running) throw new AppException(ErrorCode.CHAT_REPLY_IN_PROGRESS);
  }

  private async findByClientId(
    client: Prisma.TransactionClient,
    conversationId: string,
    clientId: string,
  ): Promise<Exchange | null> {
    const row = await client.chatMessage.findUnique({
      where: { conversationId_clientId: { conversationId, clientId } },
      select: { ...messageSelect, reply: { select: messageSelect } },
    });
    if (!row?.reply) return null;
    const { reply, ...message } = row;
    return { message, reply };
  }

  private async reply(conversationId: string, messageId: string): Promise<MessageRow> {
    const row = await this.prisma.chatMessage.findFirst({
      where: { id: messageId, conversationId, role: ChatRole.ASSISTANT },
      select: messageSelect,
    });
    if (!row) throw new AppException(ErrorCode.CHAT_MESSAGE_NOT_FOUND);
    return row;
  }

  private async toExchange(exchange: Exchange, studentId: string): Promise<ChatExchange> {
    const [[message, reply], quota] = await Promise.all([
      this.conversations.toMessages([exchange.message, exchange.reply], studentId),
      this.conversations.quota(studentId),
    ]);
    return { message, reply, quota };
  }

  private async start(
    conversation: ConversationRow,
    exchange: Exchange,
    reservation: AiReservation,
    studentId: string,
  ): Promise<ChatExchange> {
    // Đăng ký trước mọi bước chờ khác: từ đây dừng, xóa, tắt máy chủ đều tìm thấy câu trả lời này
    const live = new LiveReply(exchange.reply.id, conversation.id);
    this.live.add(live);
    const result = this.toExchange(exchange, studentId);
    live.finished = result
      .then(
        ({ message, reply }) =>
          this.gateway.send(studentId, 'chat:start', {
            conversationId: conversation.id,
            message,
            reply,
          }),
        () => {},
      )
      .then(() => this.run(live, conversation, exchange.message, reservation, studentId))
      .catch((error: unknown) => this.logger.error(`Lỗi khi trả lời: ${describe(error)}`))
      .finally(() => this.live.remove(live.messageId));
    return result;
  }

  private async run(
    live: LiveReply,
    conversation: ConversationRow,
    message: MessageRow,
    reservation: AiReservation,
    studentId: string,
  ): Promise<void> {
    const questionId = conversation.examQuestion?.questionId ?? null;
    let sources: StoredSource[] = [];
    let result: AiStreamResult | null = null;
    let beating = false;
    const heartbeat = setInterval(() => {
      if (beating) return;
      beating = true;
      this.beat(live, studentId, questionId)
        .catch((error: unknown) => this.logger.warn(`Không lưu được tạm: ${describe(error)}`))
        .finally(() => (beating = false));
    }, HEARTBEAT_MS);

    try {
      const context = await this.context.build({ studentId, conversation, message });
      sources = context.sources;
      result = await this.ai.stream({
        feature: AiFeature.CHAT,
        userId: studentId,
        systemInstruction: CHAT_SYSTEM,
        messages: context.messages,
        attachments: context.attachments,
        signal: live.controller.signal,
        onText: (text) => {
          const offset = live.text.length;
          live.text += text;
          this.gateway.send(studentId, 'chat:delta', {
            conversationId: conversation.id,
            messageId: live.messageId,
            offset,
            text,
          });
        },
        fake: () =>
          fakeReply({ hasQuestion: context.hasQuestion, documents: context.sources.length }),
      });
    } catch (error) {
      // AI_UNAVAILABLE đã được AiGateway ghi nhật ký; không ghi nội dung hội thoại
      if (!(error instanceof AppException)) {
        this.logger.error(`Không trả lời được: ${describe(error)}`);
      }
    } finally {
      clearInterval(heartbeat);
    }

    const status = finalStatus(live, result);
    if (status === ChatMessageStatus.FAILED) await reservation.release();
    await this.prisma.chatMessage.updateMany({
      where: { id: live.messageId, status: ChatMessageStatus.STREAMING },
      data: {
        status,
        content: live.text,
        model: result?.model ?? null,
        // Lỗi khi chưa có chữ thì không có gì để tham khảo
        sources: live.text ? sources : [],
      },
    });
    await this.announceEnd(live, studentId, questionId);
  }

  private async beat(live: LiveReply, studentId: string, questionId: string | null) {
    const { count } = await this.prisma.chatMessage.updateMany({
      where: { id: live.messageId, status: ChatMessageStatus.STREAMING },
      data: { content: live.text },
    });
    if (count === 0) void live.abort('GONE');
    else if (await this.locks.lockOf(studentId, questionId)) void live.abort('LOCKED');
  }

  /** Đọc lại từ CSDL: câu trả lời có thể đã bị xóa hoặc kết thúc ở nơi khác */
  private async announceEnd(live: LiveReply, studentId: string, questionId: string | null) {
    const row = await this.prisma.chatMessage.findUnique({
      where: { id: live.messageId },
      select: messageSelect,
    });
    if (!row) return;
    const [[reply], quota, lock] = await Promise.all([
      this.conversations.toMessages([row], studentId),
      this.conversations.quota(studentId),
      this.locks.lockOf(studentId, questionId),
    ]);
    this.gateway.send(studentId, 'chat:end', {
      conversationId: live.conversationId,
      messageId: row.id,
      status: row.status,
      reply: lock ? null : reply,
      quota,
    });
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function finalStatus(live: LiveReply, result: AiStreamResult | null): ChatMessageStatus {
  if (result?.status === 'done') return ChatMessageStatus.DONE;
  if (live.cause === 'STOP') return ChatMessageStatus.STOPPED;
  return live.text ? ChatMessageStatus.INCOMPLETE : ChatMessageStatus.FAILED;
}

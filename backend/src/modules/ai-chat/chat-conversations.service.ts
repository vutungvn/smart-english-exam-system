import { Injectable } from '@nestjs/common';
import type { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { WithMeta } from '../../common/types/api-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { paginate, toPrismaPage } from '../../common/utils/pagination.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AiFeature, AttemptStatus, ChatMessageStatus } from '../../generated/prisma/enums.js';
import { AiGateway } from '../../infra/ai/ai-gateway.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { SystemSettingsService } from '../../infra/settings/system-settings.service.js';
import type { AiQuota } from '../ai-explanations/ai-explanations.types.js';
import type {
  ChatConversationDetail,
  ChatConversationItem,
  ChatMessageItem,
  ChatMessagePage,
  ChatStatus,
  StoredSource,
} from './ai-chat.types.js';
import { ChatLiveReplies } from './chat-live-replies.js';
import { ChatLockService } from './chat-lock.service.js';
import { ChatPapersService } from './chat-papers.service.js';
import { titleForQuestion } from './chat-prompt.js';
import { ChatSourcesService } from './chat-sources.service.js';
import type { ChatMessagesQueryDto, OpenChatConversationDto } from './dto/ai-chat.dto.js';

const SUBMITTED: AttemptStatus[] = [AttemptStatus.SUBMITTED, AttemptStatus.GRADED];
/** Câu trả lời đang chạy được cập nhật 3 giây một lần; lâu hơn mức này là máy chủ đã tắt giữa chừng */
const STALE_REPLY_MS = 20_000;

const conversationSelect = {
  id: true,
  title: true,
  attemptId: true,
  examQuestionId: true,
  createdAt: true,
  lastMessageAt: true,
  examQuestion: {
    select: { questionId: true, section: { select: { skill: true, part: true } } },
  },
} satisfies Prisma.ChatConversationSelect;

export type ConversationRow = Prisma.ChatConversationGetPayload<{
  select: typeof conversationSelect;
}>;

export const messageSelect = {
  id: true,
  seq: true,
  role: true,
  status: true,
  content: true,
  sources: true,
  createdAt: true,
} satisfies Prisma.ChatMessageSelect;

export type MessageRow = Prisma.ChatMessageGetPayload<{ select: typeof messageSelect }>;

function toItem(row: ConversationRow, locked: boolean): ChatConversationItem {
  const { id, title, attemptId, examQuestionId, examQuestion, createdAt, lastMessageAt } = row;
  const question =
    attemptId && examQuestionId && examQuestion
      ? { attemptId, examQuestionId, ...examQuestion.section }
      : null;
  return { id, title, question, locked, createdAt, lastMessageAt };
}

/** Hội thoại của học viên với trợ giảng AI: mở, xem, đổi tên, xóa. Chỉ chủ hội thoại, không ai khác */
@Injectable()
export class ChatConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiGateway,
    private readonly settings: SystemSettingsService,
    private readonly locks: ChatLockService,
    private readonly sources: ChatSourcesService,
    private readonly live: ChatLiveReplies,
    private readonly papers: ChatPapersService,
  ) {}

  async status(user: AuthUser): Promise<ChatStatus> {
    await this.closeStaleReplies(this.prisma, user.id);
    const [lock, quota, active] = await Promise.all([
      this.locks.lockOf(user.id, null),
      this.quota(user.id),
      this.prisma.chatMessage.findFirst({
        where: { conversation: { studentId: user.id }, status: ChatMessageStatus.STREAMING },
        select: { conversationId: true },
      }),
    ]);
    return {
      lockedByExam: lock !== null,
      simulated: this.ai.usesFake,
      quota,
      activeConversationId: active?.conversationId ?? null,
    };
  }

  async quota(studentId: string): Promise<AiQuota> {
    const { chatDailyLimit } = await this.settings.get('ai');
    return this.ai.usage(AiFeature.CHAT, studentId, chatDailyLimit);
  }

  /** Hỏi về một câu: vào tiếp hội thoại cũ của câu đó. Hỏi chung: dùng lại hội thoại còn trống */
  async open(dto: OpenChatConversationDto, user: AuthUser): Promise<ChatConversationDetail> {
    if (dto.attemptId && dto.examQuestionId) {
      return this.openForQuestion(dto.attemptId, dto.examQuestionId, user);
    }
    await this.locks.assertUnlocked(user.id, null);
    const empty = await this.prisma.chatConversation.findFirst({
      where: { studentId: user.id, attemptId: null, lastMessageAt: null },
      select: conversationSelect,
    });
    const row =
      empty ??
      (await this.prisma.chatConversation.create({
        data: { studentId: user.id },
        select: conversationSelect,
      }));
    return this.toDetail(row, user.id);
  }

  /** Hội thoại đã có tin, mới nhất trước */
  async list(query: PaginationQueryDto, user: AuthUser): Promise<WithMeta<ChatConversationItem[]>> {
    const where = {
      studentId: user.id,
      lastMessageAt: { not: null },
    } satisfies Prisma.ChatConversationWhereInput;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.chatConversation.findMany({
        where,
        orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
        select: conversationSelect,
        ...toPrismaPage(query),
      }),
      this.prisma.chatConversation.count({ where }),
    ]);
    const locked = await this.locks.lockedQuestions(
      user.id,
      rows.flatMap((row) => row.examQuestion?.questionId ?? []),
    );
    const items = rows.map((row) =>
      toItem(row, !!row.examQuestion && locked.has(row.examQuestion.questionId)),
    );
    return paginate(items, total, query);
  }

  /** Hội thoại của chính học viên và đang không bị khóa */
  async owned(id: string, user: AuthUser): Promise<ConversationRow> {
    const row = await this.prisma.chatConversation.findFirst({
      where: { id, studentId: user.id },
      select: conversationSelect,
    });
    if (!row) throw new AppException(ErrorCode.CHAT_CONVERSATION_NOT_FOUND);
    await this.locks.assertUnlocked(user.id, row.examQuestion?.questionId ?? null);
    return row;
  }

  async detail(id: string, user: AuthUser): Promise<ChatConversationDetail> {
    return this.toDetail(await this.owned(id, user), user.id);
  }

  async rename(id: string, title: string, user: AuthUser): Promise<ChatConversationItem> {
    const row = await this.owned(id, user);
    const { count } = await this.prisma.chatConversation.updateMany({
      where: { id: row.id },
      data: { title },
    });
    if (count === 0) throw new AppException(ErrorCode.CHAT_CONVERSATION_NOT_FOUND);
    return toItem({ ...row, title }, false);
  }

  /** Xóa hẳn cả tin nhắn; đang trả lời thì ngừng trước. Lượt đã dùng không trả lại */
  async remove(id: string, user: AuthUser): Promise<void> {
    await this.owned(id, user);
    await this.live.abortConversation(id);
    await this.prisma.chatConversation.deleteMany({ where: { id, studentId: user.id } });
  }

  async messages(
    id: string,
    query: ChatMessagesQueryDto,
    user: AuthUser,
  ): Promise<ChatMessagePage> {
    await this.owned(id, user);
    await this.closeStaleReplies(this.prisma, user.id);
    const rows = await this.prisma.chatMessage.findMany({
      where: { conversationId: id, seq: { lt: query.before } },
      orderBy: { seq: 'desc' },
      take: query.limit + 1,
      select: messageSelect,
    });
    const hasMore = rows.length > query.limit;
    const page = rows.slice(0, query.limit).reverse();
    return { items: await this.toMessages(page, user.id), hasMore };
  }

  async toMessages(rows: MessageRow[], studentId: string): Promise<ChatMessageItem[]> {
    const sources = await this.sources.resolve(
      studentId,
      rows.map((row) => row.sources as unknown as StoredSource[]),
    );
    return rows.map((row, index) => ({
      ...row,
      // Bản lưu trễ vài giây so với chữ đã phát: lấy phần mới nhất để ghép khớp với các đoạn kế tiếp
      content:
        row.status === ChatMessageStatus.STREAMING
          ? (this.live.get(row.id)?.text ?? row.content)
          : row.content,
      sources: sources[index],
    }));
  }

  /** Câu trả lời dang dở do máy chủ tắt giữa chừng: đóng lại để học viên không bị kẹt */
  async closeStaleReplies(client: Prisma.TransactionClient, studentId: string): Promise<void> {
    const stale = {
      conversation: { studentId },
      status: ChatMessageStatus.STREAMING,
      updatedAt: { lt: new Date(Date.now() - STALE_REPLY_MS) },
    } satisfies Prisma.ChatMessageWhereInput;
    await client.chatMessage.updateMany({
      where: { ...stale, content: '' },
      data: { status: ChatMessageStatus.FAILED },
    });
    await client.chatMessage.updateMany({
      where: { ...stale, content: { not: '' } },
      data: { status: ChatMessageStatus.INCOMPLETE },
    });
  }

  /** Hội thoại đã kiểm tra khóa, kèm số câu và kết quả của câu đang hỏi */
  private async toDetail(row: ConversationRow, studentId: string): Promise<ChatConversationDetail> {
    const item = toItem(row, false);
    if (!item.question) return { ...item, questionNumber: null, answeredWrong: false };
    const { attemptId, examQuestionId } = item.question;
    const [papers, answer] = await Promise.all([
      this.papers.load(studentId, [attemptId]),
      this.prisma.attemptAnswer.findUnique({
        where: { attemptId_examQuestionId: { attemptId, examQuestionId } },
        select: { isCorrect: true },
      }),
    ]);
    const question = papers
      .get(attemptId)
      ?.questions.find((entry) => entry.examQuestionId === examQuestionId);
    return {
      ...item,
      questionNumber: question?.number ?? null,
      answeredWrong: answer?.isCorrect === false,
    };
  }

  private async openForQuestion(
    attemptId: string,
    examQuestionId: string,
    user: AuthUser,
  ): Promise<ChatConversationDetail> {
    const attempt = (await this.papers.load(user.id, [attemptId])).get(attemptId);
    if (!attempt) throw new AppException(ErrorCode.ATTEMPT_NOT_FOUND);
    if (!SUBMITTED.includes(attempt.status)) {
      throw new AppException(ErrorCode.ATTEMPT_NOT_SUBMITTED);
    }
    const question = attempt.questions.find((item) => item.examQuestionId === examQuestionId);
    if (!question) throw new AppException(ErrorCode.ATTEMPT_QUESTION_NOT_FOUND);
    const { questionId, skill, part, number } = question;
    await this.locks.assertUnlocked(user.id, questionId);

    // Hai tab mở cùng lúc: khóa duy nhất (bài làm, câu) bảo đảm chỉ có một hội thoại. Không dùng
    // upsert vì khi lấy kèm quan hệ, Prisma tách thành đọc rồi ghi, tab chậm hơn sẽ gặp lỗi trùng
    await this.prisma.chatConversation.createMany({
      data: {
        studentId: user.id,
        attemptId,
        examQuestionId,
        title: titleForQuestion(skill, part, number),
      },
      skipDuplicates: true,
    });
    const row = await this.prisma.chatConversation.findUniqueOrThrow({
      where: { attemptId_examQuestionId: { attemptId, examQuestionId } },
      select: conversationSelect,
    });
    return this.toDetail(row, user.id);
  }
}

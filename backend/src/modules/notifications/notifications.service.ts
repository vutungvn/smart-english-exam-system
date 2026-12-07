import { Injectable, Logger } from '@nestjs/common';
import type { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { WithMeta } from '../../common/types/api-response.js';
import { paginate, toPrismaPage } from '../../common/utils/pagination.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { NotificationType } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { NotificationsGateway } from './notifications.gateway.js';
import type { NotificationData, NotificationItem } from './notifications.types.js';

export interface NewNotification {
  type: NotificationType;
  title: string;
  message: string;
  data?: NotificationData;
}

const itemSelect = {
  id: true,
  type: true,
  title: true,
  message: true,
  data: true,
  readAt: true,
  createdAt: true,
} satisfies Prisma.NotificationSelect;

type ItemRow = Prisma.NotificationGetPayload<{ select: typeof itemSelect }>;

function toItem(row: ItemRow): NotificationItem {
  return { ...row, data: (row.data ?? null) as NotificationData | null };
}

/** Thông báo của người dùng (SPRINT-56): lưu DB rồi phát qua WebSocket; xem, đánh dấu đã đọc */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  /**
   * Lưu và phát một thông báo. Không bao giờ ném lỗi: thông báo hỏng không được làm hỏng việc chính
   * (chấm bài, tự nộp bài) đã xong trước đó
   */
  async notify(userId: string, input: NewNotification): Promise<void> {
    try {
      const row = await this.prisma.notification.create({
        data: { userId, ...input, data: input.data ? { ...input.data } : undefined },
        select: itemSelect,
      });
      this.gateway.send(userId, toItem(row));
    } catch (error) {
      this.logger.error(`Không gửi được thông báo ${input.type}: ${(error as Error).message}`);
    }
  }

  /**
   * Mỗi bài làm chỉ giữ một thông báo chưa đọc của loại này (nhiều câu cùng lỗi chỉ báo một lần):
   * chưa có thì tạo và phát qua WebSocket, đã có thì cập nhật nội dung tại chỗ, không phát lại
   * (tránh hiện thêm toast). Khóa advisory theo (loại, bài làm) giữ đến hết transaction: các job
   * chấm chạy song song lần lượt vào, job sau thấy thông báo job trước vừa tạo, và nội dung soạn
   * trong khóa (ví dụ số câu lỗi) luôn tính trên dữ liệu mới nhất. Không bao giờ ném lỗi như notify
   */
  async notifyOncePerAttempt(
    userId: string,
    attemptId: string,
    type: NotificationType,
    compose: (tx: Prisma.TransactionClient) => Promise<Pick<NewNotification, 'title' | 'message'>>,
  ): Promise<void> {
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        // pg_advisory_xact_lock trả về void: dùng $executeRaw, $queryRaw không đọc được cột void
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`notification:${type}:${attemptId}`}))`;
        const content = await compose(tx);
        const unread = await tx.notification.findFirst({
          where: { userId, type, readAt: null, data: { path: ['attemptId'], equals: attemptId } },
          select: { id: true },
        });
        if (unread) {
          await tx.notification.update({ where: { id: unread.id }, data: content });
          return null;
        }
        return tx.notification.create({
          data: { userId, type, ...content, data: { attemptId } },
          select: itemSelect,
        });
      });
      // Phát sau khi commit: client không nhận thông báo của transaction bị rollback
      if (created) this.gateway.send(userId, toItem(created));
    } catch (error) {
      this.logger.error(`Không gửi được thông báo ${type}: ${(error as Error).message}`);
    }
  }

  async list(userId: string, query: PaginationQueryDto): Promise<WithMeta<NotificationItem[]>> {
    const where = { userId };
    // Theo chỉ mục ix_notifications_user_created (user_id, created_at DESC)
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: itemSelect,
        ...toPrismaPage(query),
      }),
      this.prisma.notification.count({ where }),
    ]);
    return paginate(rows.map(toItem), total, query);
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  /** Chỉ thông báo của chính mình; đã đọc rồi thì giữ nguyên thời điểm đọc cũ */
  async markRead(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    if (count > 0) return;
    const exists = await this.prisma.notification.count({ where: { id, userId } });
    if (!exists) throw new AppException(ErrorCode.NOTIFICATION_NOT_FOUND);
  }

  async markAllRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}

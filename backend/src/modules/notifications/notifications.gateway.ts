import { WebSocketGateway } from '@nestjs/websockets';
import { AuthenticatedGateway } from '../auth/authenticated.gateway.js';
import { TokenService } from '../auth/token.service.js';
import { NOTIFICATION_EVENT, type NotificationItem } from './notifications.types.js';

interface NotificationEvents {
  [NOTIFICATION_EVENT]: NotificationItem;
}

/** Socket.IO namespace /notifications (SPRINT-56): phát thông báo mới tới mọi tab của người nhận */
@WebSocketGateway({ namespace: 'notifications' })
export class NotificationsGateway extends AuthenticatedGateway<NotificationEvents> {
  constructor(tokens: TokenService) {
    super(tokens);
  }

  /** Không ai đang mở thì thôi (đã lưu DB để xem ở chuông) */
  send(userId: string, item: NotificationItem): void {
    this.emit(userId, NOTIFICATION_EVENT, item);
  }
}

import { WebSocketGateway } from '@nestjs/websockets';
import { PermissionModule } from '../../common/constants/permissions.js';
import { RoleCode } from '../../common/constants/roles.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { PermissionAction } from '../../generated/prisma/enums.js';
import { PermissionsService } from '../../infra/permissions/permissions.service.js';
import { AuthenticatedGateway } from '../auth/authenticated.gateway.js';
import { TokenService } from '../auth/token.service.js';
import type { ChatEvents } from './ai-chat.types.js';

/**
 * Socket.IO namespace /chat (SPRINT-64): phát câu trả lời của trợ giảng theo từng đoạn tới mọi tab của
 * học viên. Gửi tin, dừng, thử lại đi qua REST để dùng chung kiểm tra quyền, dữ liệu và mã lỗi
 */
@WebSocketGateway({ namespace: 'chat' })
export class ChatGateway extends AuthenticatedGateway<ChatEvents> {
  constructor(
    tokens: TokenService,
    private readonly permissions: PermissionsService,
  ) {
    super(tokens);
  }

  protected override async authorize(user: AuthUser): Promise<void> {
    const allowed =
      user.role === RoleCode.STUDENT &&
      !user.mustChangePassword &&
      (await this.permissions.has(user.role, PermissionModule.AI_CHAT, PermissionAction.VIEW));
    if (!allowed) throw new Error('Không có quyền dùng trợ giảng');
  }

  send<E extends keyof ChatEvents>(studentId: string, event: E, payload: ChatEvents[E]): void {
    this.emit(studentId, event, payload);
  }
}

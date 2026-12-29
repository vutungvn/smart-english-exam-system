import { Logger } from '@nestjs/common';
import {
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { DefaultEventsMap, Namespace, Socket } from 'socket.io';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import type { TokenService } from './token.service.js';

/** setTimeout chỉ nhận tối đa 2^31 - 1 ms (khoảng 24,8 ngày) */
const MAX_TIMER_MS = 2_147_483_647;

/** Máy khách chỉ nhận, không gửi sự kiện nào lên */
type NoClientEvents = Record<string, never>;
interface SocketData {
  userId: string;
  expiresAt: Date | null;
  expiryTimer?: NodeJS.Timeout;
}

const userRoom = (userId: string): string => `user:${userId}`;

/**
 * Phần chung của các namespace Socket.IO: trình duyệt kết nối kèm access token (`auth: { token }`),
 * mỗi người dùng một room nên mở nhiều tab đều nhận. Token sai hoặc hết hạn thì từ chối kết nối
 * (connect_error "UNAUTHORIZED"); kết nối đang mở bị ngắt khi token hết hạn (máy khách làm mới token rồi
 * kết nối lại) hoặc khi tài khoản bị khóa. Máy chủ chỉ phát, không nhận sự kiện nào từ máy khách
 */
export abstract class AuthenticatedGateway<Events extends object>
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  protected readonly logger = new Logger(this.constructor.name);

  @WebSocketServer()
  private readonly server!: Namespace<NoClientEvents, DefaultEventsMap, NoClientEvents, SocketData>;

  protected constructor(private readonly tokens: TokenService) {}

  /** Điều kiện riêng của namespace, ném lỗi để từ chối kết nối */
  protected authorize(_user: AuthUser): void | Promise<void> {}

  afterInit(namespace: Namespace<NoClientEvents, DefaultEventsMap, NoClientEvents, SocketData>) {
    // Middleware chạy trước khi kết nối được chấp nhận: lỗi ở đây thành connect_error phía máy khách
    namespace.use((socket, next) => {
      this.authenticate(socket).then(
        () => next(),
        () => next(new Error(ErrorCode.UNAUTHORIZED)),
      );
    });
    // Tài khoản vừa bị khóa: ngắt mọi tab đang mở, không chờ access token hết hạn (SPRINT-79)
    this.tokens.onUserLocked((userId) => namespace.in(userRoom(userId)).disconnectSockets(true));
  }

  handleConnection(
    socket: Socket<NoClientEvents, DefaultEventsMap, NoClientEvents, SocketData>,
  ): void {
    const { userId, expiresAt } = socket.data;
    void socket.join(userRoom(userId));
    if (expiresAt) {
      const ms = Math.min(Math.max(0, expiresAt.getTime() - Date.now()), MAX_TIMER_MS);
      socket.data.expiryTimer = setTimeout(() => socket.disconnect(true), ms);
    }
  }

  handleDisconnect(
    socket: Socket<NoClientEvents, DefaultEventsMap, NoClientEvents, SocketData>,
  ): void {
    clearTimeout(socket.data.expiryTimer);
  }

  /** Phát tới mọi tab đang mở của người dùng; không ai mở thì thôi */
  protected emit<E extends keyof Events & string>(
    userId: string,
    event: E,
    payload: Events[E],
  ): void {
    // Gateway chưa khởi tạo (test, script không mở cổng) thì bỏ qua
    if (!this.server) return;
    this.server.to(userRoom(userId)).emit(event, payload);
  }

  private async authenticate(
    socket: Socket<NoClientEvents, DefaultEventsMap, NoClientEvents, SocketData>,
  ): Promise<void> {
    const { token } = socket.handshake.auth as { token?: unknown };
    if (typeof token !== 'string' || !token) throw new Error('Thiếu access token');
    const user = await this.tokens.verifyAccessToken(token);
    if (await this.tokens.isUserLocked(user.id)) throw new Error('Tài khoản đã bị khóa');
    // Phiên hạn chế của giáo viên chưa duyệt chỉ xem hồ sơ duyệt, không nhận dữ liệu realtime
    if (user.pendingApproval) throw new Error('Tài khoản chưa được phê duyệt');
    await this.authorize(user);
    socket.data.userId = user.id;
    socket.data.expiresAt = this.tokens.accessTokenExpiresAt(token);
    this.logger.debug(`Người dùng ${user.id} kết nối ${socket.nsp.name}`);
  }
}

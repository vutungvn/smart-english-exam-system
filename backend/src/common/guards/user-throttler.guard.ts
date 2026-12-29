import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../types/auth-user.js';

/**
 * Giới hạn tần suất cho mọi route HTTP, chạy ngay sau JwtAuthGuard nên biết người gọi là ai: đếm theo
 * tài khoản, khách thì đếm theo IP. Mức riêng của từng route đặt bằng @Throttle({ default: ... })
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected override shouldSkip(context: ExecutionContext): Promise<boolean> {
    return Promise.resolve(context.getType() !== 'http');
  }

  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const { user } = req as unknown as Partial<AuthenticatedRequest>;
    return user ? Promise.resolve(`user:${user.id}`) : super.getTracker(req);
  }
}

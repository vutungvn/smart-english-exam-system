import { Injectable } from '@nestjs/common';

/**
 * Vì sao một câu trả lời bị ngừng: học viên bấm dừng · bắt đầu làm bài · hội thoại đã xóa hoặc câu trả
 * lời đã được nơi khác kết thúc · máy chủ tắt
 */
export type AbortCause = 'STOP' | 'LOCKED' | 'GONE' | 'SHUTDOWN';

export class LiveReply {
  readonly controller = new AbortController();
  text = '';
  /** Lý do đầu tiên được giữ, bấm dừng rồi xóa thì vẫn là dừng */
  cause: AbortCause | null = null;
  /** Xong khi câu trả lời đã lưu và báo cho trình duyệt */
  finished: Promise<void> = Promise.resolve();

  constructor(
    readonly messageId: string,
    readonly conversationId: string,
  ) {}

  abort(cause: AbortCause): Promise<void> {
    this.cause ??= cause;
    this.controller.abort();
    return this.finished;
  }
}

/** Các câu trả lời đang chạy trong tiến trình này; trạng thái chính thức vẫn nằm ở CSDL */
@Injectable()
export class ChatLiveReplies {
  private readonly replies = new Map<string, LiveReply>();

  add(reply: LiveReply): void {
    this.replies.set(reply.messageId, reply);
  }

  remove(messageId: string): void {
    this.replies.delete(messageId);
  }

  get(messageId: string): LiveReply | undefined {
    return this.replies.get(messageId);
  }

  async abortConversation(conversationId: string): Promise<void> {
    await this.abortWhere((reply) => reply.conversationId === conversationId, 'GONE');
  }

  async abortAll(cause: AbortCause): Promise<void> {
    await this.abortWhere(() => true, cause);
  }

  private async abortWhere(match: (reply: LiveReply) => boolean, cause: AbortCause) {
    const replies = [...this.replies.values()].filter(match);
    await Promise.all(replies.map((reply) => reply.abort(cause)));
  }
}

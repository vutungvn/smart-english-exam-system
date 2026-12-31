import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { AttemptStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { SYNC_GRACE_SECONDS, withinDeadline } from '../attempts/attempt-rules.js';

export type ChatLock =
  typeof ErrorCode.CHAT_LOCKED_BY_EXAM | typeof ErrorCode.CHAT_LOCKED_BY_PRACTICE;

/**
 * Khóa trợ giảng khi học viên đang làm bài: thi tính giờ thì khóa toàn bộ, kể cả xem hội thoại cũ;
 * luyện không tính giờ thì chỉ khóa hội thoại về các câu trong bài đó
 */
@Injectable()
export class ChatLockService {
  constructor(private readonly prisma: PrismaService) {}

  async lockOf(studentId: string, questionId: string | null): Promise<ChatLock | null> {
    const attempts = await this.activeAttempts(studentId);
    if (attempts.some((attempt) => attempt.expiresAt)) return ErrorCode.CHAT_LOCKED_BY_EXAM;
    if (!questionId) return null;
    const locked = await this.practising(attempts, [questionId]);
    return locked.has(questionId) ? ErrorCode.CHAT_LOCKED_BY_PRACTICE : null;
  }

  async assertUnlocked(studentId: string, questionId: string | null): Promise<void> {
    const lock = await this.lockOf(studentId, questionId);
    if (lock) throw new AppException(lock);
  }

  /** Các câu (trong danh sách) đang nằm trong bài luyện dở; ném lỗi nếu đang thi tính giờ */
  async lockedQuestions(studentId: string, questionIds: string[]): Promise<Set<string>> {
    const attempts = await this.activeAttempts(studentId);
    if (attempts.some((attempt) => attempt.expiresAt)) {
      throw new AppException(ErrorCode.CHAT_LOCKED_BY_EXAM);
    }
    return this.practising(attempts, questionIds);
  }

  /** Bài đang làm. Bài tính giờ đã quá hạn (chờ hệ thống tự nộp) thì không khóa nữa */
  private async activeAttempts(studentId: string) {
    const rows = await this.prisma.examAttempt.findMany({
      where: { studentId, status: AttemptStatus.IN_PROGRESS },
      select: { examId: true, sectionId: true, expiresAt: true },
    });
    const now = new Date();
    return rows.filter((row) => withinDeadline(row.expiresAt, now, SYNC_GRACE_SECONDS));
  }

  /** So theo câu trong ngân hàng, vì cùng một câu có thể nằm ở nhiều đề */
  private async practising(
    attempts: { examId: string; sectionId: string | null }[],
    questionIds: string[],
  ): Promise<Set<string>> {
    if (attempts.length === 0 || questionIds.length === 0) return new Set();
    const rows = await this.prisma.examQuestion.findMany({
      where: {
        questionId: { in: questionIds },
        OR: attempts.map(({ examId, sectionId }) => ({
          section: { examId, id: sectionId ?? undefined },
        })),
      },
      select: { questionId: true },
    });
    return new Set(rows.map((row) => row.questionId));
  }
}

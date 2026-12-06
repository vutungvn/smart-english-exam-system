import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import type { WithMeta } from '../../common/types/api-response.js';
import { paginate, toPrismaPage } from '../../common/utils/pagination.js';
import type { Env } from '../../config/env.schema.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { TeacherApplicationStatus, UserStatus } from '../../generated/prisma/enums.js';
import { AuditContext } from '../../infra/audit/audit-context.js';
import { MailService } from '../../infra/mail/mail.service.js';
import type { MailContent } from '../../infra/mail/mail.types.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import type { AdminApplicationQueryDto } from './dto/admin-application-query.dto.js';
import type { RejectApplicationDto } from './dto/reject-application.dto.js';
import { applicationSelect, TeacherApplicationsService } from './teacher-applications.service.js';
import type {
  AdminTeacherApplicationDetail,
  AdminTeacherApplicationListItem,
} from './teacher-applications.types.js';
import { applicationApprovedTemplate } from './templates/application-approved.template.js';
import { applicationRejectedTemplate } from './templates/application-rejected.template.js';

const PENDING = TeacherApplicationStatus.PENDING;

/**
 * Hàng chờ duyệt: hồ sơ đang chờ của giáo viên đã xác minh email (chưa xác minh thì chưa chắc email
 * là thật, admin chưa cần xem). Dashboard đếm số chờ duyệt theo đúng điều kiện này
 */
export const REVIEW_QUEUE_WHERE = {
  status: PENDING,
  teacher: { user: { emailVerifiedAt: { not: null } } },
} satisfies Prisma.TeacherApplicationWhereInput;

const teacherSelect = {
  id: true,
  fullName: true,
  email: true,
  avatarUrl: true,
  status: true,
} satisfies Prisma.UserSelect;

const listSelect = {
  id: true,
  status: true,
  organization: true,
  specialization: true,
  credentialFiles: true,
  submittedAt: true,
  reviewedAt: true,
  teacher: { select: { user: { select: teacherSelect } } },
} satisfies Prisma.TeacherApplicationSelect;

const detailSelect = {
  ...applicationSelect,
  teacherId: true,
  reviewer: { select: { id: true, fullName: true } },
  teacher: {
    select: {
      user: { select: { ...teacherSelect, emailVerifiedAt: true, createdAt: true } },
    },
  },
} satisfies Prisma.TeacherApplicationSelect;

type ListRow = Prisma.TeacherApplicationGetPayload<{ select: typeof listSelect }>;
type DetailRow = Prisma.TeacherApplicationGetPayload<{ select: typeof detailSelect }>;

@Injectable()
export class AdminTeacherApplicationsService {
  private readonly loginUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly applications: TeacherApplicationsService,
    private readonly mail: MailService,
    private readonly audit: AuditContext,
    config: ConfigService<Env, true>,
  ) {
    this.loginUrl = `${config.get('APP_URL', { infer: true }).replace(/\/+$/, '')}/login`;
  }

  async findAll(
    query: AdminApplicationQueryDto,
  ): Promise<WithMeta<AdminTeacherApplicationListItem[]>> {
    const q = query.q || undefined;
    const pending = query.queue === 'PENDING';
    const where: Prisma.TeacherApplicationWhereInput = {
      ...(pending
        ? REVIEW_QUEUE_WHERE
        : {
            status: { in: [TeacherApplicationStatus.APPROVED, TeacherApplicationStatus.REJECTED] },
          }),
      ...(q && {
        teacher: {
          user: {
            ...(pending && REVIEW_QUEUE_WHERE.teacher.user),
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          },
        },
      }),
    };
    // Hàng chờ: cũ nhất trước để không bỏ sót; đã xét: mới xét nhất trước.
    // Thêm id để thứ tự ổn định khi trùng thời điểm (phân trang không lặp/sót)
    const orderBy: Prisma.TeacherApplicationOrderByWithRelationInput[] = pending
      ? [{ submittedAt: 'asc' }, { id: 'asc' }]
      : [{ reviewedAt: 'desc' }, { id: 'asc' }];

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.teacherApplication.findMany({
        where,
        select: listSelect,
        orderBy,
        ...toPrismaPage(query),
      }),
      this.prisma.teacherApplication.count({ where }),
    ]);
    return paginate(rows.map(toListItem), total, query);
  }

  async findOne(id: string): Promise<AdminTeacherApplicationDetail> {
    const row = await this.findOrThrow(id);
    const others = await this.prisma.teacherApplication.findMany({
      where: { teacherId: row.teacherId, id: { not: id } },
      orderBy: { submittedAt: 'desc' },
      select: applicationSelect,
    });

    return {
      ...this.applications.toView(row),
      reviewer: row.reviewer,
      reviewable: isReviewable(row),
      teacher: row.teacher.user,
      otherApplications: others.map((other) => this.applications.toView(other)),
    };
  }

  /**
   * Duyệt: hồ sơ APPROVED, giáo viên được đánh dấu đã duyệt (đơn vị, chuyên môn lấy theo hồ sơ vừa
   * duyệt), tài khoản chờ duyệt chuyển ACTIVE. Tài khoản đang bị khóa thì giữ khóa: mở khóa sau sẽ
   * về ACTIVE vì giáo viên đã được duyệt
   */
  async approve(id: string, adminId: string): Promise<AdminTeacherApplicationDetail> {
    const row = await this.findReviewableOrThrow(id);
    const user = row.teacher.user;
    const accountStatus =
      user.status === UserStatus.PENDING_APPROVAL ? UserStatus.ACTIVE : user.status;

    await this.prisma.$transaction(async (tx) => {
      await this.markReviewed(tx, id, adminId, { status: TeacherApplicationStatus.APPROVED });
      await tx.teacher.update({
        where: { userId: row.teacherId },
        data: {
          isApproved: true,
          organization: row.organization,
          specialization: row.specialization,
        },
      });
      await tx.user.updateMany({
        where: { id: row.teacherId, status: UserStatus.PENDING_APPROVAL },
        data: { status: UserStatus.ACTIVE },
      });
    });

    this.audit.setBefore({ applicationStatus: PENDING, accountStatus: user.status });
    this.audit.setAfter({ applicationStatus: TeacherApplicationStatus.APPROVED, accountStatus });
    this.audit.setMeta({ teacherId: row.teacherId });

    this.sendMail(
      user.email,
      applicationApprovedTemplate({ fullName: user.fullName, link: this.loginUrl }),
    );
    return this.findOne(id);
  }

  /** Từ chối: hồ sơ REJECTED kèm lý do; tài khoản vẫn chờ duyệt (phiên hạn chế, xem được lý do) */
  async reject(
    id: string,
    adminId: string,
    dto: RejectApplicationDto,
  ): Promise<AdminTeacherApplicationDetail> {
    const row = await this.findReviewableOrThrow(id);
    const user = row.teacher.user;

    await this.prisma.$transaction(async (tx) => {
      await this.markReviewed(tx, id, adminId, {
        status: TeacherApplicationStatus.REJECTED,
        rejectReason: dto.reason,
      });
    });

    this.audit.setBefore({ applicationStatus: PENDING });
    this.audit.setAfter({ applicationStatus: TeacherApplicationStatus.REJECTED });
    this.audit.setMeta({ teacherId: row.teacherId, reason: dto.reason });

    this.sendMail(
      user.email,
      applicationRejectedTemplate({
        fullName: user.fullName,
        reason: dto.reason,
        link: this.loginUrl,
      }),
    );
    return this.findOne(id);
  }

  /**
   * Điều kiện status = PENDING trong WHERE: hai admin (hai tab) xét cùng lúc thì chỉ lần đầu
   * thành công, lần sau không cập nhật được dòng nào
   */
  private async markReviewed(
    tx: Prisma.TransactionClient,
    id: string,
    adminId: string,
    data: Prisma.TeacherApplicationUpdateManyMutationInput,
  ): Promise<void> {
    const { count } = await tx.teacherApplication.updateMany({
      where: { id, status: PENDING },
      data: { ...data, reviewedBy: adminId, reviewedAt: new Date() },
    });
    if (count === 0) throw new AppException(ErrorCode.TEACHER_APPLICATION_ALREADY_REVIEWED);
  }

  // Gửi sau khi đã lưu quyết định; gửi lỗi chỉ ghi log, quyết định vẫn giữ nguyên
  private sendMail(to: string, content: MailContent): void {
    this.mail.sendInBackground({ to, ...content });
  }

  private async findOrThrow(id: string): Promise<DetailRow> {
    const row = await this.prisma.teacherApplication.findUnique({
      where: { id },
      select: detailSelect,
    });
    if (!row) throw new AppException(ErrorCode.TEACHER_APPLICATION_NOT_FOUND);
    return row;
  }

  private async findReviewableOrThrow(id: string): Promise<DetailRow> {
    const row = await this.findOrThrow(id);
    if (row.status !== PENDING) {
      throw new AppException(ErrorCode.TEACHER_APPLICATION_ALREADY_REVIEWED);
    }
    if (!row.teacher.user.emailVerifiedAt) {
      throw new AppException(ErrorCode.TEACHER_APPLICATION_EMAIL_UNVERIFIED);
    }
    return row;
  }
}

function isReviewable(row: DetailRow): boolean {
  return row.status === PENDING && row.teacher.user.emailVerifiedAt !== null;
}

function toListItem({
  credentialFiles,
  teacher,
  ...row
}: ListRow): AdminTeacherApplicationListItem {
  return {
    ...row,
    fileCount: Array.isArray(credentialFiles) ? credentialFiles.length : 0,
    teacher: teacher.user,
  };
}

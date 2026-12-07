import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { fieldError } from '../../common/errors/field-error.js';
import type { InMemoryFile } from '../../common/types/in-memory-file.js';
import { Prisma } from '../../generated/prisma/client.js';
import { TeacherApplicationStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { MediaUrlService } from '../media/media-url.service.js';
import type { ResubmitApplicationDto } from './dto/resubmit-application.dto.js';
import { TeacherApplicationNotifier } from './teacher-application-notifier.service.js';
import type { CredentialFileView, MyTeacherApplication } from './teacher-applications.types.js';
import { TeacherCredentialsService } from './teacher-credentials.service.js';
import {
  CREDENTIAL_LIMITS,
  CREDENTIALS_FIELD,
  credentialFileId,
  KEEP_FILES_FIELD,
  type CredentialFile,
} from './teacher-credentials.js';

/** Các cột của một lần gửi hồ sơ mà giáo viên (và admin) được xem */
export const applicationSelect = {
  id: true,
  status: true,
  organization: true,
  specialization: true,
  credentialFiles: true,
  rejectReason: true,
  submittedAt: true,
  reviewedAt: true,
} satisfies Prisma.TeacherApplicationSelect;

type ApplicationRow = Prisma.TeacherApplicationGetPayload<{ select: typeof applicationSelect }>;

@Injectable()
export class TeacherApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaUrls: MediaUrlService,
    private readonly credentials: TeacherCredentialsService,
    private readonly notifier: TeacherApplicationNotifier,
  ) {}

  /** Các lần gửi hồ sơ của chính giáo viên, mới nhất trước (phần tử đầu là trạng thái hiện tại) */
  async listMine(teacherId: string): Promise<MyTeacherApplication[]> {
    const applications = await this.prisma.teacherApplication.findMany({
      where: { teacherId },
      orderBy: { submittedAt: 'desc' },
      select: applicationSelect,
    });
    return applications.map((application) => this.toView(application));
  }

  /**
   * Gửi lại hồ sơ sau khi lần gần nhất bị từ chối: tạo lần gửi mới (PENDING), các lần cũ giữ nguyên
   * làm lịch sử. Giữ được tệp của lần bị từ chối (theo mã tệp) và thêm tệp mới, tổng tối đa 3.
   * Tệp cũ không giữ lại cũng không xóa: lịch sử vẫn cần xem lại. Trả về toàn bộ các lần gửi
   */
  async resubmit(
    teacherId: string,
    dto: ResubmitApplicationDto,
    files: InMemoryFile[],
  ): Promise<MyTeacherApplication[]> {
    const latest = await this.prisma.teacherApplication.findFirst({
      where: { teacherId },
      orderBy: { submittedAt: 'desc' },
      select: { status: true, credentialFiles: true },
    });
    if (latest?.status === TeacherApplicationStatus.PENDING) {
      throw new AppException(ErrorCode.TEACHER_APPLICATION_PENDING_EXISTS);
    }
    if (latest?.status !== TeacherApplicationStatus.REJECTED) {
      throw new AppException(ErrorCode.TEACHER_APPLICATION_NOT_RESUBMITTABLE);
    }

    // Chỉ giữ được tệp của chính lần bị từ chối này, không tham chiếu được tệp của người khác
    const previous = latest.credentialFiles as CredentialFile[];
    const kept = dto.keepFileIds.map((id) => {
      const file = previous.find(({ key }) => credentialFileId(key) === id);
      if (!file) throw fieldError(KEEP_FILES_FIELD, 'Tệp giữ lại không thuộc lần gửi trước');
      return file;
    });
    // Kiểm tra tổng số tệp trước khi lưu tệp mới, tránh lưu rồi lại phải xóa
    if (kept.length + files.length > CREDENTIAL_LIMITS.maxFiles) {
      throw fieldError(
        CREDENTIALS_FIELD,
        `Tối đa ${CREDENTIAL_LIMITS.maxFiles} tệp minh chứng, tính cả tệp giữ lại`,
      );
    }

    const stored = await this.credentials.store(files);
    try {
      await this.prisma.teacherApplication.create({
        data: {
          teacherId,
          organization: dto.organization,
          specialization: dto.specialization,
          credentialFiles: [...kept, ...stored],
        },
      });
    } catch (error) {
      // Lỗi ghi DB: dọn tệp mới vừa lưu (tệp cũ thuộc lần trước, giữ nguyên)
      await this.credentials.removeQuietly(stored);
      // Chỉ mục một phần: mỗi giáo viên tối đa một hồ sơ chờ. Hai yêu cầu cùng lúc thì lần sau lỗi
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppException(ErrorCode.TEACHER_APPLICATION_PENDING_EXISTS);
      }
      throw error;
    }

    await this.notifier.submitted(teacherId, { resubmitted: true });
    return this.listMine(teacherId);
  }

  /**
   * Một lần gửi hồ sơ kèm URL có chữ ký của tệp minh chứng (dùng cả ở trang duyệt của admin).
   * Chép từng trường: bản ghi truyền vào có thể kèm cột khác không được trả ra ngoài
   */
  toView(row: ApplicationRow): MyTeacherApplication {
    return {
      id: row.id,
      status: row.status,
      organization: row.organization,
      specialization: row.specialization,
      credentialFiles: this.withUrls(row.credentialFiles as CredentialFile[]),
      rejectReason: row.rejectReason,
      submittedAt: row.submittedAt,
      reviewedAt: row.reviewedAt,
    };
  }

  /** Không trả key trong kho, chỉ trả URL có chữ ký phát cho người đang xem */
  withUrls(files: CredentialFile[]): CredentialFileView[] {
    return files.flatMap(({ key, name, contentType, size }) => {
      const url = this.mediaUrls.credentialUrl(key);
      return url ? [{ id: credentialFileId(key), name, contentType, size, url }] : [];
    });
  }
}

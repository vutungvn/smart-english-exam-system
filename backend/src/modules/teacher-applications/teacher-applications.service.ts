import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { MediaUrlService } from '../media/media-url.service.js';
import type { CredentialFile } from './teacher-credentials.js';
import type { CredentialFileView, MyTeacherApplication } from './teacher-applications.types.js';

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
      return url ? [{ name, contentType, size, url }] : [];
    });
  }
}

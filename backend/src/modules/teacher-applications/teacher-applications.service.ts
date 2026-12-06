import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { MediaUrlService } from '../media/media-url.service.js';
import type { CredentialFile } from './teacher-credentials.js';
import type { CredentialFileView, MyTeacherApplication } from './teacher-applications.types.js';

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
      select: {
        id: true,
        status: true,
        organization: true,
        specialization: true,
        credentialFiles: true,
        rejectReason: true,
        submittedAt: true,
        reviewedAt: true,
      },
    });

    return applications.map(({ credentialFiles, ...application }) => ({
      ...application,
      credentialFiles: this.withUrls(credentialFiles as CredentialFile[]),
    }));
  }

  /** Không trả key trong kho, chỉ trả URL có chữ ký phát cho người đang xem */
  private withUrls(files: CredentialFile[]): CredentialFileView[] {
    return files.flatMap(({ key, name, contentType, size }) => {
      const url = this.mediaUrls.credentialUrl(key);
      return url ? [{ name, contentType, size, url }] : [];
    });
  }
}

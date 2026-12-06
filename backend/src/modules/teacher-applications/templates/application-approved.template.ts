import { escapeHtml } from '../../../common/utils/escape-html.js';
import type { MailContent } from '../../../infra/mail/mail.types.js';

interface ApplicationApprovedParams {
  fullName: string;
  /** Trang đăng nhập */
  link: string;
}

export function applicationApprovedTemplate({
  fullName,
  link,
}: ApplicationApprovedParams): MailContent {
  const name = escapeHtml(fullName);
  const href = escapeHtml(link);

  return {
    subject: 'Hồ sơ giáo viên Smart English Exam đã được duyệt',
    text: [
      `Chào ${fullName},`,
      '',
      'Chúc mừng! Hồ sơ đăng ký giáo viên của bạn trên Smart English Exam đã được duyệt.',
      'Từ bây giờ bạn có thể soạn câu hỏi, đề thi và chấm bài trong khu giáo viên.',
      'Đăng nhập tại:',
      link,
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; font-size: 15px; line-height: 1.6; color: #1f2937">
        <p>Chào <strong>${name}</strong>,</p>
        <p>Chúc mừng! Hồ sơ đăng ký giáo viên của bạn trên Smart English Exam <strong>đã được duyệt</strong>.</p>
        <p>Từ bây giờ bạn có thể soạn câu hỏi, đề thi và chấm bài trong khu giáo viên.</p>
        <p>
          <a href="${href}"
             style="display: inline-block; padding: 10px 20px; background: #2563eb;
                    color: #ffffff; text-decoration: none; border-radius: 6px">
            Đăng nhập
          </a>
        </p>
        <p>Nếu nút không hoạt động, sao chép liên kết sau vào trình duyệt:<br />
          <a href="${href}">${href}</a>
        </p>
      </div>
    `,
  };
}

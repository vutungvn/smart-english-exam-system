import { escapeHtml } from '../../../common/utils/escape-html.js';
import type { MailContent } from '../../../infra/mail/mail.types.js';

interface ApplicationRejectedParams {
  fullName: string;
  reason: string;
  /** Trang đăng nhập: đăng nhập xong vào thẳng trang trạng thái hồ sơ */
  link: string;
}

export function applicationRejectedTemplate({
  fullName,
  reason,
  link,
}: ApplicationRejectedParams): MailContent {
  const name = escapeHtml(fullName);
  // Lý do do admin nhập: escape rồi giữ xuống dòng
  const reasonHtml = escapeHtml(reason).replace(/\r?\n/g, '<br />');
  const href = escapeHtml(link);

  return {
    subject: 'Kết quả xét duyệt hồ sơ giáo viên Smart English Exam',
    text: [
      `Chào ${fullName},`,
      '',
      'Rất tiếc, hồ sơ đăng ký giáo viên của bạn trên Smart English Exam chưa được chấp thuận.',
      '',
      'Lý do:',
      reason,
      '',
      'Đăng nhập để xem lại hồ sơ đã gửi:',
      link,
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; font-size: 15px; line-height: 1.6; color: #1f2937">
        <p>Chào <strong>${name}</strong>,</p>
        <p>Rất tiếc, hồ sơ đăng ký giáo viên của bạn trên Smart English Exam <strong>chưa được chấp thuận</strong>.</p>
        <div style="margin: 16px 0; padding: 12px 16px; background: #fef2f2; border-left: 4px solid #dc2626;
                    border-radius: 4px; color: #7f1d1d">
          <p style="margin: 0 0 4px; font-weight: bold">Lý do</p>
          <p style="margin: 0">${reasonHtml}</p>
        </div>
        <p>
          <a href="${href}"
             style="display: inline-block; padding: 10px 20px; background: #2563eb;
                    color: #ffffff; text-decoration: none; border-radius: 6px">
            Xem hồ sơ
          </a>
        </p>
        <p>Nếu nút không hoạt động, sao chép liên kết sau vào trình duyệt:<br />
          <a href="${href}">${href}</a>
        </p>
      </div>
    `,
  };
}

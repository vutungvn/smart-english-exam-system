import { FileClock, ShieldCheck, UserCheck } from 'lucide-react';
import { useRecordingRetention } from '@/hooks/use-recording-retention';
import { Section, SectionHeading } from './Section';
import { t, useTranslation } from '@/i18n';

// Theo chính sách dữ liệu của hệ thống (kế hoạch D14, D19): ẩn danh trước khi gửi AI,
// đồng ý riêng trước khi ghi âm, tệp ghi âm tự xóa sau số ngày cấu hình (mặc định 30)
const buildItems = (retentionDays: number) => [
  {
    icon: ShieldCheck,
    title: t('Ẩn danh trước khi gửi AI'),
    description: t(
      'Tên, email và mã tài khoản được loại bỏ trước khi bài làm được gửi tới AI chấm điểm.',
    ),
  },
  {
    icon: FileClock,
    title: t('Ghi âm tự xóa sau {{retentionDays}} ngày', { retentionDays }),
    description: t(
      'Bài nói Speaking chỉ dùng để chấm điểm và tự động xóa khỏi hệ thống sau {{retentionDays}} ngày.',
      { retentionDays },
    ),
  },
  {
    icon: UserCheck,
    title: t('Bạn toàn quyền quyết định'),
    description: t('Hệ thống chỉ ghi âm khi bạn đồng ý riêng trước bài Speaking đầu tiên.'),
  },
];

export function DataSafetySection() {
  const { t } = useTranslation();
  const items = buildItems(useRecordingRetention());

  return (
    <Section>
      <SectionHeading
        eyebrow={t('Bảo mật')}
        title={t('Dữ liệu của bạn được bảo vệ')}
        description={t(
          'Cam kết minh bạch về cách hệ thống xử lý dữ liệu cá nhân và bài làm của bạn.',
        )}
      />

      <ul className="mt-12 grid grid-cols-1 gap-5 rounded-3xl bg-accent p-5 sm:p-8 md:grid-cols-3">
        {items.map(({ icon: Icon, title, description }) => (
          <li key={title} className="surface-card p-6">
            <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-primary">
              <Icon className="size-5" />
            </span>
            <h3 className="mt-4 font-bold text-foreground">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

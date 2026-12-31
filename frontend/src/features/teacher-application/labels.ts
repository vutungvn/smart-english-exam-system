import { CircleCheck, CircleX, Hourglass, type LucideIcon } from 'lucide-react';
import type { TeacherApplicationStatus } from '@/api/generated';
import { msg, type Msg } from '@/i18n';

interface StatusMeta {
  label: Msg;
  /** Thẻ trạng thái lớn ở đầu trang */
  title: Msg;
  description: Msg;
  icon: LucideIcon;
  /** Vòng tròn chứa icon */
  iconClass: string;
  /** Nhãn nhỏ trong lịch sử các lần gửi */
  pill: string;
}

// Màu "Chờ duyệt" khớp nhãn trạng thái tài khoản ở trang quản lý người dùng của admin
export const APPLICATION_STATUS_META: Record<TeacherApplicationStatus, StatusMeta> = {
  PENDING: {
    label: msg('Chờ duyệt'),
    title: msg('Hồ sơ đang chờ duyệt'),
    description: msg(
      'Quản trị viên đang xem xét hồ sơ của bạn. Bạn sẽ nhận được email khi có kết quả, hoặc quay lại trang này để theo dõi.',
    ),
    icon: Hourglass,
    iconClass: 'bg-accent text-brand ring-accent/60',
    pill: 'bg-accent text-brand-deep',
  },
  REJECTED: {
    label: msg('Bị từ chối'),
    title: msg('Hồ sơ chưa được chấp thuận'),
    description: msg(
      'Quản trị viên đã từ chối hồ sơ này với lý do bên dưới. Bạn có thể sửa lại và gửi hồ sơ mới.',
    ),
    icon: CircleX,
    iconClass: 'bg-danger-soft text-destructive ring-danger-soft/60',
    pill: 'bg-danger-soft text-destructive',
  },
  APPROVED: {
    label: msg('Đã duyệt'),
    title: msg('Hồ sơ đã được duyệt'),
    description: msg(
      'Chúc mừng! Bạn đã có thể soạn câu hỏi, đề thi và chấm bài trong khu giáo viên.',
    ),
    icon: CircleCheck,
    iconClass: 'bg-success-soft text-success ring-success-soft/60',
    pill: 'bg-success-soft text-success',
  },
};

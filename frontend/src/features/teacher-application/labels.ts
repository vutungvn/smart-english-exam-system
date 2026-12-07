import { CircleCheck, CircleX, Hourglass, type LucideIcon } from 'lucide-react';
import type { TeacherApplicationStatus } from '@/api/generated';

interface StatusMeta {
  label: string;
  /** Thẻ trạng thái lớn ở đầu trang */
  title: string;
  description: string;
  icon: LucideIcon;
  /** Vòng tròn chứa icon */
  iconClass: string;
  /** Nhãn nhỏ trong lịch sử các lần gửi */
  pill: string;
}

// Màu "Chờ duyệt" khớp nhãn trạng thái tài khoản ở trang quản lý người dùng của admin
export const APPLICATION_STATUS_META: Record<TeacherApplicationStatus, StatusMeta> = {
  PENDING: {
    label: 'Chờ duyệt',
    title: 'Hồ sơ đang chờ duyệt',
    description:
      'Quản trị viên đang xem xét hồ sơ của bạn. Bạn sẽ nhận được email khi có kết quả, hoặc quay lại trang này để theo dõi.',
    icon: Hourglass,
    iconClass: 'bg-indigo-50 text-indigo-600 ring-indigo-50/60',
    pill: 'bg-indigo-50 text-indigo-700',
  },
  REJECTED: {
    label: 'Bị từ chối',
    title: 'Hồ sơ chưa được chấp thuận',
    description:
      'Quản trị viên đã từ chối hồ sơ này với lý do bên dưới. Bạn có thể sửa lại và gửi hồ sơ mới.',
    icon: CircleX,
    iconClass: 'bg-danger-soft text-destructive ring-danger-soft/60',
    pill: 'bg-danger-soft text-destructive',
  },
  APPROVED: {
    label: 'Đã duyệt',
    title: 'Hồ sơ đã được duyệt',
    description: 'Chúc mừng! Bạn đã có thể soạn câu hỏi, đề thi và chấm bài trong khu giáo viên.',
    icon: CircleCheck,
    iconClass: 'bg-emerald-50 text-emerald-600 ring-emerald-50/60',
    pill: 'bg-emerald-50 text-emerald-700',
  },
};

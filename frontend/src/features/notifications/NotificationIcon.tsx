import {
  CircleCheck,
  Clock,
  TriangleAlert,
  UserCheck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import type { NotificationType } from '@/api/generated';
import { cn } from '@/lib/utils';

const TYPE_ICONS: Record<NotificationType, { icon: LucideIcon; className: string }> = {
  ATTEMPT_GRADED: { icon: CircleCheck, className: 'bg-success-soft text-success' },
  ATTEMPT_AUTO_SUBMITTED: { icon: Clock, className: 'bg-accent text-primary' },
  GRADING_FAILED: { icon: TriangleAlert, className: 'bg-danger-soft text-destructive' },
  TEACHER_REVIEWED: {
    icon: UserCheck,
    className: 'bg-skill-speaking-soft text-skill-speaking-ink',
  },
  TEACHER_APPLICATION_SUBMITTED: { icon: UserPlus, className: 'bg-accent text-brand' },
};

/** Icon theo loại thông báo, dùng chung cho danh sách trong chuông và toast */
export function NotificationIcon({ type }: { type: NotificationType }) {
  const { icon: Icon, className } = TYPE_ICONS[type];
  return (
    <span
      aria-hidden
      className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', className)}
    >
      <Icon className="size-4.5" />
    </span>
  );
}

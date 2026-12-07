import type { TeacherApplicationQueue } from '@/api/generated';
import { adminPath } from '@/features/admin/admin-nav';

export const APPLICATIONS_PATH = adminPath('teacher-applications');
export const applicationPath = (id: string) => `${APPLICATIONS_PATH}/${id}`;

export const QUEUE_OPTIONS: { value: TeacherApplicationQueue; label: string }[] = [
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'REVIEWED', label: 'Đã xét' },
];

/** Khớp RejectApplicationDto ở backend */
export const REJECT_REASON = { min: 10, max: 500 } as const;

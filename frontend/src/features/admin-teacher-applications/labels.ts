import type { TeacherApplicationQueue } from '@/api/generated';
import { adminPath } from '@/features/admin/admin-nav';
import { msg, type Msg } from '@/i18n';

export const APPLICATIONS_PATH = adminPath('teacher-applications');
export const applicationPath = (id: string) => `${APPLICATIONS_PATH}/${id}`;

export const QUEUE_OPTIONS: { value: TeacherApplicationQueue; label: Msg }[] = [
  { value: 'PENDING', label: msg('Chờ duyệt') },
  { value: 'REVIEWED', label: msg('Đã xét') },
];

/** Khớp RejectApplicationDto ở backend */
export const REJECT_REASON = { min: 10, max: 500 } as const;

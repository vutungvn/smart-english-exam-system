import type { ReactNode } from 'react';
import type { MyTeacherApplication } from '@/api/generated';
import { formatDateTime } from '@/features/profile/format';
import { CredentialFileList } from './CredentialFileList';
import { useTranslation } from '@/i18n';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-[11px] font-bold tracking-wider text-subtle uppercase">{label}</dt>
      <dd className="text-sm break-words text-foreground">{children}</dd>
    </div>
  );
}

/** Nội dung một lần gửi hồ sơ: thời điểm gửi, xét duyệt, đơn vị, chuyên môn, tệp minh chứng */
export function ApplicationDetails({ application }: { application: MyTeacherApplication }) {
  const { t } = useTranslation();
  return (
    <dl className="flex flex-col gap-3.5 rounded-xl border border-border bg-surface-low p-4">
      <div className="grid grid-cols-1 gap-3.5 min-[400px]:grid-cols-2">
        <Row label={t('Ngày gửi')}>{formatDateTime(application.submittedAt)}</Row>
        {application.reviewedAt && (
          <Row label={t('Ngày xét duyệt')}>{formatDateTime(application.reviewedAt)}</Row>
        )}
      </div>
      <Row label={t('Đơn vị công tác')}>{application.organization}</Row>
      <Row label={t('Chuyên môn giảng dạy')}>{application.specialization}</Row>
      <Row label={t('Minh chứng')}>
        <CredentialFileList files={application.credentialFiles} />
      </Row>
    </dl>
  );
}

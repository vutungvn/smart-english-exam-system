import { useState } from 'react';
import { toApiError } from '@/api/errors';
import type { ExportFormat } from '@/api/generated';
import { FORMAT_NAMES } from '../report-meta';
import { useTranslation } from '@/i18n';

/** Thông báo sau khi xuất tệp: thành công thì báo đã tải, lỗi (quá nhiều dòng…) thì hiện lý do */
export function useExportFeedback(what: string) {
  const { t } = useTranslation();
  const [flash, setFlash] = useState<string>();
  const [error, setError] = useState<string>();

  const run = async (format: ExportFormat, task: () => Promise<unknown>) => {
    setFlash(undefined);
    setError(undefined);
    try {
      await task();
      setFlash(
        t('Đã tải xuống {{what}} dạng {{fileType}} theo kỳ và bộ lọc hiện tại.', {
          what,
          fileType: FORMAT_NAMES[format],
        }),
      );
    } catch (err) {
      setError(toApiError(err).message);
    }
  };

  return {
    flash,
    error,
    run,
    dismissFlash: () => setFlash(undefined),
    dismissError: () => setError(undefined),
  };
}

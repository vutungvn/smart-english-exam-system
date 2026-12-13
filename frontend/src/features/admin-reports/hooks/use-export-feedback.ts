import { useState } from 'react';
import { toApiError } from '@/api/errors';
import type { ExportFormat } from '@/api/generated';
import { FORMAT_NAMES } from '../report-meta';

/** Thông báo sau khi xuất tệp: thành công thì báo đã tải, lỗi (quá nhiều dòng…) thì hiện lý do */
export function useExportFeedback(what: string) {
  const [flash, setFlash] = useState<string>();
  const [error, setError] = useState<string>();

  const run = async (format: ExportFormat, task: () => Promise<unknown>) => {
    setFlash(undefined);
    setError(undefined);
    try {
      await task();
      setFlash(`Đã tải xuống ${what} dạng ${FORMAT_NAMES[format]} theo kỳ và bộ lọc hiện tại.`);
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

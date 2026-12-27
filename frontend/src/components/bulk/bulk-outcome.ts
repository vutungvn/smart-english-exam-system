import type { BulkSkippedItem } from '@/api/generated';
import { t } from '@/i18n';

export interface BulkOutcome {
  /** "Đã xóa 45 câu hỏi" */
  message: string;
  skipped: BulkSkippedItem[];
  /** Không xóa được mục nào: banner màu cam thay vì xanh */
  nothingDeleted: boolean;
}

/** Ghép thông báo từ kết quả API xóa nhiều */
export function toOutcome(
  result: { deleted: number; skipped: BulkSkippedItem[] },
  noun: string,
  extra = '',
): BulkOutcome {
  const message =
    result.deleted > 0
      ? t('Đã xóa {{deleted}} {{noun}}{{extra}}', { deleted: result.deleted, noun, extra })
      : t('Không xóa được {{noun}} nào', { noun });
  return { message, skipped: result.skipped, nothingDeleted: result.deleted === 0 };
}

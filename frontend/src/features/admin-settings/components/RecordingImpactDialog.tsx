import { Trash2, TriangleAlert } from 'lucide-react';
import { AppDialog } from '@/components/AppDialog';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/i18n';
import { currentLocale } from '@/i18n/format';

export interface RecordingImpactState {
  days: number;
  /** null: không đếm được (lỗi mạng), vẫn hỏi xác nhận */
  count: number | null;
}

interface RecordingImpactDialogProps {
  impact: RecordingImpactState | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

/** Cảnh báo trước khi giảm số ngày giữ: bản ghi quá hạn bị xóa vĩnh viễn ở lần dọn kế tiếp */
export function RecordingImpactDialog({
  impact,
  busy,
  onClose,
  onConfirm,
}: RecordingImpactDialogProps) {
  const { t } = useTranslation();
  return (
    <AppDialog
      open={impact !== null}
      onOpenChange={(value) => !value && onClose()}
      busy={busy}
      title={t('Giảm số ngày giữ bản ghi âm?')}
      description={t('Bản ghi đã nộp quá {{days}} ngày sẽ bị xóa khỏi hệ thống.', {
        days: impact?.days ?? '',
      })}
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            className="h-11 rounded-xl px-4"
            disabled={busy}
            onClick={onClose}
          >
            {t('Quay lại')}
          </Button>
          <Button
            type="button"
            className="h-11 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
            disabled={busy}
            onClick={() => void onConfirm()}
          >
            <Trash2 />
            {busy ? t('Đang lưu…') : t('Vẫn lưu')}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3 rounded-2xl bg-danger-soft p-4 text-sm text-on-danger-soft">
        <TriangleAlert className="mt-0.5 size-5 shrink-0" />
        <div className="space-y-1">
          <p className="font-semibold">
            {impact?.count == null
              ? t('Không đếm được số bản ghi bị ảnh hưởng.')
              : t('{{total}} bản ghi âm sẽ bị xóa vĩnh viễn lúc 3 giờ sáng.', {
                  total: impact.count.toLocaleString(currentLocale()),
                })}
          </p>
          <p>
            {t(
              'Không khôi phục lại được. Điểm, nội dung lời nói và nhận xét của bài làm vẫn giữ nguyên.',
            )}
          </p>
        </div>
      </div>
    </AppDialog>
  );
}

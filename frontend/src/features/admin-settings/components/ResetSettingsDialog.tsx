import { RotateCcw } from 'lucide-react';
import { AppDialog } from '@/components/AppDialog';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/i18n';

interface ResetSettingsDialogProps {
  open: boolean;
  title: string;
  busy: boolean;
  /** Form đang có thay đổi chưa lưu */
  dirty: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ResetSettingsDialog({
  open,
  title,
  busy,
  dirty,
  onClose,
  onConfirm,
}: ResetSettingsDialogProps) {
  const { t } = useTranslation();
  return (
    <AppDialog
      open={open}
      onOpenChange={(value) => !value && onClose()}
      busy={busy}
      title={t('Khôi phục mặc định?')}
      description={t('Mọi tham số của nhóm "{{title}}" trở về giá trị mặc định của hệ thống.', {
        title,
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
            {t('Để sau')}
          </Button>
          <Button
            type="button"
            className="h-11 rounded-xl px-4"
            disabled={busy}
            onClick={() => void onConfirm()}
          >
            <RotateCcw />
            {busy ? t('Đang khôi phục…') : t('Khôi phục')}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">
        {t('Thay đổi có hiệu lực ngay và được ghi vào nhật ký kiểm toán.')}
        {dirty && ` ${t('Phần đang sửa chưa lưu cũng sẽ mất.')}`}
      </p>
    </AppDialog>
  );
}

import { ListRestart, LoaderCircle } from 'lucide-react';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { usePracticeSetActions } from '../use-practice-set-actions';
import { useTranslation } from '@/i18n';

/** "Làm lại" bộ luyện tập AI ngay tại trang kết quả, xem lại (bộ không có trang đề để quay về) */
export function RedoPracticeButton({ setId, className }: { setId: string; className?: string }) {
  const { t } = useTranslation();
  const actions = usePracticeSetActions();
  return (
    <div className="space-y-2">
      <Button
        type="button"
        className={cn('w-full rounded-xl font-semibold', className)}
        disabled={actions.starting}
        onClick={() => void actions.start(setId)}
      >
        {actions.starting ? <LoaderCircle className="animate-spin" /> : <ListRestart />}
        {t('Làm lại bộ này')}
      </Button>
      {actions.error && <FormAlert message={actions.error} onClose={actions.clearError} />}
    </div>
  );
}

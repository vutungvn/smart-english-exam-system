import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useDeleteQuestionMutation } from '@/api/generated';
import { AppDialog } from '@/components/AppDialog';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/i18n';

interface DeleteQuestionDialogProps {
  /** Câu đang chờ xác nhận xóa; null thì đóng hộp thoại */
  question: { id: string; content: string } | null;
  onClose: () => void;
  onDeleted: () => void;
}

// Xóa mềm ở backend: đề thi, bài làm cũ vẫn giữ tham chiếu tới câu này
export function DeleteQuestionDialog({ question, onClose, onDeleted }: DeleteQuestionDialogProps) {
  const { t } = useTranslation();
  const [deleteQuestion, { isLoading }] = useDeleteQuestionMutation();
  const [error, setError] = useState<string>();

  const close = () => {
    setError(undefined);
    onClose();
  };

  const confirm = async () => {
    if (!question) return;
    setError(undefined);
    try {
      await deleteQuestion(question.id).unwrap();
      onDeleted();
    } catch (err) {
      const apiError = toApiError(err);
      // Đã bị xóa ở tab khác: coi như xong, danh sách tự tải lại
      if (apiError.code === 'QUESTION_NOT_FOUND') {
        onDeleted();
        return;
      }
      setError(
        apiError.code === 'FORBIDDEN'
          ? t('Bạn chỉ xóa được câu hỏi do mình tạo')
          : apiError.message,
      );
    }
  };

  return (
    <AppDialog
      open={question !== null}
      onOpenChange={(open) => !open && close()}
      title={t('Xóa câu hỏi?')}
      description={t(
        'Câu hỏi sẽ không còn hiện trong ngân hàng và không chọn được khi tạo đề mới. Đề thi đã dùng câu này vẫn giữ nguyên.',
      )}
      busy={isLoading}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-xl px-4"
            disabled={isLoading}
            onClick={close}
          >
            {t('Hủy')}
          </Button>
          <Button
            type="button"
            className="h-11 rounded-xl bg-destructive px-4 text-white hover:bg-destructive/90"
            disabled={isLoading}
            onClick={() => void confirm()}
          >
            <Trash2 />
            {isLoading ? t('Đang xóa…') : t('Xóa câu hỏi')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {question && (
          <blockquote className="line-clamp-3 rounded-xl border-l-4 border-destructive/50 bg-surface-low px-4 py-3 text-sm text-foreground">
            {question.content}
          </blockquote>
        )}
        {error && <FormAlert message={error} onClose={() => setError(undefined)} />}
      </div>
    </AppDialog>
  );
}

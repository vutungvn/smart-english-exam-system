import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { toApiError } from '@/api/errors';
import {
  useDiscardPracticeSetMutation,
  useStartAttemptMutation,
  type PracticeSetItem,
} from '@/api/generated';
import { attemptPath } from '@/features/practice/practice-meta';
import { useTranslation } from '@/i18n';

/**
 * Thao tác trên một bộ luyện tập: làm tiếp, làm lại (bài mới, cùng bộ câu), bỏ bộ đang làm dở.
 * Lỗi giữ lại để hiện ở chỗ bấm
 */
export function usePracticeSetActions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [startAttempt, startState] = useStartAttemptMutation();
  const [discardSet, discardState] = useDiscardPracticeSetMutation();
  const [error, setError] = useState<string | null>(null);

  const start = async (setId: string) => {
    setError(null);
    try {
      const res = await startAttempt({ id: setId, startAttemptDto: { mode: 'FULL' } }).unwrap();
      void navigate(attemptPath(res.data.id));
    } catch (cause) {
      setError(toApiError(cause).message);
    }
  };

  /** Có bài đang làm dở thì mở bài đó, chưa có (bài đầu đã hủy) thì bắt đầu bài mới */
  const resume = (set: Pick<PracticeSetItem, 'id' | 'inProgressAttemptId'>) => {
    if (set.inProgressAttemptId) void navigate(attemptPath(set.inProgressAttemptId));
    else void start(set.id);
  };

  /** true khi bỏ được */
  const discard = async (setId: string): Promise<boolean> => {
    setError(null);
    try {
      const res = await discardSet(setId).unwrap();
      toast.success(
        res.data.removed
          ? t('Đã bỏ bộ luyện tập')
          : t('Đã hủy bài làm lại, kết quả các lần nộp trước vẫn được giữ'),
      );
      return true;
    } catch (cause) {
      setError(toApiError(cause).message);
      return false;
    }
  };

  return {
    start,
    resume,
    discard,
    starting: startState.isLoading,
    discarding: discardState.isLoading,
    error,
    clearError: () => setError(null),
  };
}

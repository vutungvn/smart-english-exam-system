import { useState } from 'react';
import { CircleAlert, LoaderCircle, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { toApiError } from '@/api/errors';
import { useRequestAnalysisMutation, type AiQuota } from '@/api/generated';
import { Button } from '@/components/ui/button';
import { formatResetTime, type AnalyzeAction } from '../analysis-meta';

interface AnalyzeBarProps {
  action: AnalyzeAction;
  quota: AiQuota | undefined;
}

/**
 * Nút yêu cầu phân tích kèm lượt còn lại. Gửi xong thì lần mới nhất được tải lại (tag 'AI Analyses')
 * và tự hỏi lại tới khi xong; số liệu không đổi thì máy chủ trả kết quả cũ, không tính lượt
 */
export function AnalyzeBar({ action, quota }: AnalyzeBarProps) {
  const [requestAnalysis, { isLoading }] = useRequestAnalysisMutation();
  const [error, setError] = useState<string | null>(null);

  if (action.kind === 'HIDDEN') return null;

  const analyze = async () => {
    setError(null);
    try {
      const { data } = await requestAnalysis().unwrap();
      if (data.reused) {
        toast.info(
          'Số liệu chưa đổi so với lần phân tích trước: đây là kết quả gần nhất, không tính lượt.',
        );
      }
    } catch (caught) {
      setError(toApiError(caught).message);
    }
  };

  return (
    <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
      <Button
        type="button"
        onClick={() => void analyze()}
        disabled={action.disabled || isLoading}
        className="h-11 rounded-xl px-5 font-semibold"
      >
        {action.kind === 'PENDING' || isLoading ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <Sparkles />
        )}
        {isLoading ? 'Đang gửi…' : action.label}
      </Button>
      <Hint action={action} quota={quota} />
      {error && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-xs text-destructive sm:max-w-72 sm:text-right"
        >
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function Hint({ action, quota }: AnalyzeBarProps) {
  if (action.kind === 'UP_TO_DATE') {
    return (
      <p className="text-xs text-subtle sm:text-right">Kết quả đã cập nhật theo số liệu mới nhất</p>
    );
  }
  if (!quota) return null;
  if (quota.remaining <= 0) {
    return (
      <p className="text-xs text-on-warning-soft sm:text-right">
        Hết lượt hôm nay · lượt mới lúc {formatResetTime(quota.resetAt)}
      </p>
    );
  }
  return (
    <p className="text-xs text-subtle tabular-nums sm:text-right">
      Còn {quota.remaining}/{quota.limit} lượt hôm nay
    </p>
  );
}

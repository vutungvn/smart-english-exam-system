import { MessageCircleQuestion } from 'lucide-react';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { useAppDispatch } from '@/hooks/hooks';
import type { QuestionTarget } from '@/store/slice/ai-chat-slice';
import { askAboutQuestion } from '../chat-actions';

/** Nút ở từng câu của trang xem lại: mở khung chat, vào hội thoại của câu đó */
export function AskTutorButton(target: QuestionTarget) {
  const can = useCan();
  const dispatch = useAppDispatch();
  if (!can(PERMISSION.AI_CHAT_VIEW) || !can(PERMISSION.AI_CHAT_CREATE)) return null;
  return (
    <button
      type="button"
      aria-label={`Hỏi trợ giảng về câu ${target.number}`}
      onClick={(event) => {
        event.currentTarget.focus(); // Safari không tự focus nút khi bấm; đóng khung cần về đúng chỗ này
        void dispatch(askAboutQuestion(target));
      }}
      className="inline-flex items-center gap-2 rounded-xl border border-skill-speaking/30 bg-skill-speaking-soft px-3.5 py-2 text-sm font-semibold text-skill-speaking-ink transition-colors hover:border-skill-speaking/60"
    >
      <MessageCircleQuestion aria-hidden className="size-4" />
      Hỏi trợ giảng
    </button>
  );
}

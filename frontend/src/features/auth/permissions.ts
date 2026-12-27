import { useCallback } from 'react';
import { useAppSelector } from '@/hooks/hooks';
import { selectCurrentUser } from '@/store/slice/auth-slice';

/**
 * Mã quyền trong ma trận quyền (<phân hệ>.<hành động>), khớp danh mục quyền của backend.
 * Chỉ để ẩn menu, nút; backend vẫn kiểm tra từng request (403 khi quyền vừa bị tắt)
 */
export const PERMISSION = {
  QUESTION_VIEW: 'question.view',
  QUESTION_CREATE: 'question.create',
  QUESTION_UPDATE: 'question.update',
  QUESTION_DELETE: 'question.delete',
  EXAM_VIEW: 'exam.view',
  EXAM_CREATE: 'exam.create',
  EXAM_UPDATE: 'exam.update',
  EXAM_DELETE: 'exam.delete',
  GRADING_VIEW: 'grading.view',
  GRADING_UPDATE: 'grading.update',
  ATTEMPT_VIEW: 'attempt.view',
  ATTEMPT_CREATE: 'attempt.create',
  ATTEMPT_UPDATE: 'attempt.update',
  RESULT_VIEW: 'result.view',
  AI_EXPLANATION_VIEW: 'ai-explanation.view',
  AI_ANALYSIS_VIEW: 'ai-analysis.view',
  AI_ANALYSIS_CREATE: 'ai-analysis.create',
  AI_PRACTICE_VIEW: 'ai-practice.view',
  AI_PRACTICE_CREATE: 'ai-practice.create',
  AI_PRACTICE_DELETE: 'ai-practice.delete',
  AI_CHAT_VIEW: 'ai-chat.view',
  AI_CHAT_CREATE: 'ai-chat.create',
  AI_CHAT_UPDATE: 'ai-chat.update',
  AI_CHAT_DELETE: 'ai-chat.delete',
  REGRADE_CREATE: 'regrade.create',
} as const;

export type PermissionCode = (typeof PERMISSION)[keyof typeof PERMISSION];

/**
 * Hàm kiểm tra quyền của người đang đăng nhập. Danh sách quyền đi kèm phiên đăng nhập, lấy lại mỗi
 * lần làm mới phiên (tải lại trang)
 */
export function useCan(): (code: PermissionCode) => boolean {
  const permissions = useAppSelector(selectCurrentUser)?.permissions;
  return useCallback((code) => permissions?.includes(code) ?? false, [permissions]);
}

export function useHasPermission(code: PermissionCode): boolean {
  return useCan()(code);
}

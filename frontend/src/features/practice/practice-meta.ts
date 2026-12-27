import type { ExamKind, ScoringScale } from '@/api/generated';
import { msg, t, type Msg } from '@/i18n';
import { currentLocale } from '@/i18n/format';

// Khu học viên: luyện đề và làm bài (SPRINT-54)

export const PRACTICE_PATH = '/app/exams';
export const practiceExamPath = (id: string) => `${PRACTICE_PATH}/${id}`;
/** Màn làm bài (chế độ tập trung, không có sidebar) */
export const attemptPath = (id: string) => `/app/attempts/${id}`;
export const attemptResultPath = (id: string) => `/app/attempts/${id}/result`;
/** Xem lại đáp án từng câu của bài đã nộp (SPRINT-55) */
export const attemptReviewPath = (id: string) => `/app/attempts/${id}/review`;
/** Mở trang xem lại đúng một câu (nguồn tham khảo, thẻ câu của trợ giảng AI) */
export const reviewQuestionPath = (id: string, examQuestionId: string) =>
  `${attemptReviewPath(id)}?q=${examQuestionId}`;
/** Lịch sử làm bài: mục "Kết quả & xem lại" trên sidebar */
export const RESULTS_PATH = '/app/results';
export const resultsPath = (examId?: string) =>
  examId ? `${RESULTS_PATH}?examId=${examId}` : RESULTS_PATH;

/** Bộ luyện tập AI của học viên (SPRINT-61): danh sách, trang tạo bộ (chọn sẵn chủ đề) */
export const AI_PRACTICE_PATH = '/app/ai-practice';
export const newPracticeSetPath = (topicId?: string) =>
  topicId ? `${AI_PRACTICE_PATH}/new?topic=${topicId}` : `${AI_PRACTICE_PATH}/new`;

export const isPracticeSet = (exam: { kind: ExamKind }) => exam.kind === 'AI_PRACTICE';

/** Trang của đề: bộ luyện tập AI không có trang đề, về danh sách bộ luyện tập */
export const examHomePath = (exam: { id: string; kind: ExamKind }) =>
  isPracticeSet(exam) ? AI_PRACTICE_PATH : practiceExamPath(exam.id);

/** Kiểu làm bài: "Luyện Part 5 · …", "Luyện tập AI", "Làm cả đề" */
export function attemptScope(attempt: {
  exam: { kind: ExamKind };
  section: { part: number; name: string } | null;
}): string {
  if (attempt.section)
    return t('Luyện Part {{part}} · {{name}}', {
      part: attempt.section.part,
      name: attempt.section.name,
    });
  return isPracticeSet(attempt.exam) ? t('Luyện tập AI') : t('Làm cả đề');
}

/** Tên loại đề cho học viên (giáo viên dùng nhãn ngắn hơn ở EXAM_TYPE_META) */
export const SCALE_META: Record<ScoringScale, { label: Msg; pill: string }> = {
  TOEIC_990: { label: msg('TOEIC Listening & Reading'), pill: 'bg-accent text-brand-deep' },
  TOEIC_SW: {
    label: msg('TOEIC Speaking & Writing'),
    pill: 'bg-skill-speaking-soft text-skill-speaking-ink',
  },
  PERCENT: { label: msg('Luyện tập'), pill: 'bg-surface-low text-muted-foreground' },
};

export const SCALE_OPTIONS: readonly ScoringScale[] = ['TOEIC_990', 'TOEIC_SW', 'PERCENT'];

/** 18:42 · 1:05:09 */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Số từ của bài viết (Writing) */
export function countWords(text: string | null | undefined): number {
  return text?.trim() ? text.trim().split(/\s+/).length : 0;
}

/** 14:20 · 16/10/2026 */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${date.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })} · ${date.toLocaleDateString(currentLocale())}`;
}

/** 14:20 (giờ trên máy người xem) */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' });
}

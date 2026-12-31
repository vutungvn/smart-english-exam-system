import type { AttemptResult, ReviewOutcome, ReviewQuestion } from '@/api/generated';
import { msg, t, type Msg } from '@/i18n';

/** Màu, nhãn của kết quả từng câu ở màn xem lại */
export const OUTCOME_META: Record<
  ReviewOutcome,
  { label: Msg; badge: string; cell: string; number: string }
> = {
  CORRECT: {
    label: msg('Đúng'),
    badge: 'bg-success-soft text-success',
    cell: 'border-skill-listening bg-skill-listening text-white dark:bg-success',
    number: 'bg-skill-listening text-white dark:bg-success',
  },
  WRONG: {
    label: msg('Sai'),
    badge: 'bg-danger-soft text-destructive',
    cell: 'border-destructive bg-destructive text-white',
    number: 'bg-destructive text-white',
  },
  SKIPPED: {
    label: msg('Bỏ trống'),
    badge: 'bg-background text-muted-foreground',
    cell: 'border-border bg-card text-muted-foreground',
    number: 'bg-border text-foreground',
  },
  PENDING: {
    label: msg('Chờ AI chấm'),
    badge: 'bg-warning-soft text-on-warning-soft',
    cell: 'border-warning bg-warning/20 text-on-warning-soft',
    number: 'bg-warning text-navy',
  },
  SCORED: {
    label: msg('Đã chấm'),
    badge: 'bg-accent text-brand-deep',
    cell: 'border-primary bg-primary text-white',
    number: 'bg-primary text-white',
  },
  FAILED: {
    label: msg('Chấm lỗi'),
    badge: 'bg-danger-soft text-on-danger-soft',
    cell: 'border-destructive/60 bg-danger-soft text-on-danger-soft',
    number: 'bg-destructive text-white',
  },
};

/** Câu đã có điểm AI: tô màu theo tỉ lệ điểm (cao xanh lá, trung bình xanh dương, thấp đỏ nhạt) */
const SCORE_CELL = {
  high: 'border-skill-listening bg-skill-listening text-white dark:bg-success',
  mid: 'border-primary bg-primary text-white',
  low: 'border-destructive/40 bg-danger-soft text-on-danger-soft',
} as const;

export function scoreLevel(score: number, max: number): keyof typeof SCORE_CELL {
  const ratio = max > 0 ? score / max : 0;
  return ratio >= 0.75 ? 'high' : ratio >= 0.4 ? 'mid' : 'low';
}

/** Màu ô số câu ở bảng câu hỏi */
export function questionCell(question: ReviewQuestion): string {
  const assessment = question.assessment;
  if (question.outcome === 'SCORED' && assessment?.score != null) {
    return SCORE_CELL[scoreLevel(assessment.score, assessment.maxScore)];
  }
  return OUTCOME_META[question.outcome].cell;
}

export type ReviewFilter = 'ALL' | 'WRONG' | 'SKIPPED' | 'FLAGGED' | 'PENDING' | 'FAILED';

export const REVIEW_FILTERS: readonly { value: ReviewFilter; label: Msg }[] = [
  { value: 'ALL', label: msg('Tất cả') },
  { value: 'WRONG', label: msg('Sai') },
  { value: 'SKIPPED', label: msg('Bỏ trống') },
  { value: 'FLAGGED', label: msg('Đã đánh dấu') },
  { value: 'PENDING', label: msg('Chờ chấm') },
  { value: 'FAILED', label: msg('Chấm lỗi') },
];

export function matchesFilter(question: ReviewQuestion, filter: ReviewFilter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'FLAGGED') return question.isFlagged;
  return question.outcome === filter;
}

/** Bài có câu Speaking/Writing (chấm bằng AI) */
export function hasOpen(result: AttemptResult): boolean {
  return result.skillScores.some((skill) => skill.openCount > 0);
}

/** Bài có câu trắc nghiệm */
export function hasChoice(result: AttemptResult): boolean {
  return result.skillScores.some((skill) => skill.total > 0);
}

/** Điểm tối đa của thang TOEIC: LR 990; SW 200 mỗi kỹ năng có trong bài */
export function scaleMax(result: AttemptResult): number | null {
  if (result.scoring === 'TOEIC_990') return 990;
  if (result.scoring === 'TOEIC_SW') {
    return 200 * result.skillScores.filter((skill) => skill.openCount > 0).length;
  }
  return null;
}

/** "650 / 990", "150 / 200", "62.5%"; null khi còn câu chờ AI chấm */
export function formatScore(result: AttemptResult): string | null {
  if (result.scaledScore === null) return null;
  const max = scaleMax(result);
  return max !== null
    ? `${result.scaledScore} / ${max}`
    : `${Number(result.scaledScore.toFixed(2))}%`;
}

/** Nhãn của điểm: "Điểm TOEIC Writing", "Điểm TOEIC", "Tỉ lệ điểm đạt" */
export function scoreLabel(result: AttemptResult): string {
  if (result.scoring === 'TOEIC_990') return t('Điểm TOEIC Listening & Reading');
  if (result.scoring === 'TOEIC_SW') {
    const skills = result.skillScores
      .filter((skill) => skill.openCount > 0)
      .map((skill) => (skill.skill === 'SPEAKING' ? 'Speaking' : 'Writing'));
    return t('Điểm TOEIC {{skills}}', { skills: skills.join(' & ') });
  }
  return hasOpen(result) ? t('Tỉ lệ điểm đạt') : t('Tỉ lệ câu đúng');
}

/** Số câu trắc nghiệm đúng / tổng câu trắc nghiệm; bài chỉ có câu mở thì là điểm thô */
export function choiceSummary(result: AttemptResult): string {
  if (!hasChoice(result)) {
    const open = result.skillScores.filter((skill) => skill.openCount > 0);
    const raw = open.every((skill) => skill.openRaw !== null)
      ? open.reduce((sum, skill) => sum + (skill.openRaw ?? 0), 0)
      : null;
    const max = open.reduce((sum, skill) => sum + skill.openMax, 0);
    return raw === null ? t('Đang chấm bài') : t('Điểm thô {{raw}}/{{max}}', { raw, max });
  }
  const total = result.correctCount + result.wrongCount + result.skippedCount;
  return t('{{correctCount}}/{{total}} câu đúng (trắc nghiệm)', {
    correctCount: result.correctCount,
    total,
  });
}

/** Bài đang chờ AI chấm: các trang kết quả hỏi lại server định kỳ */
export const GRADING_POLL_MS = 5000;

export function isGrading(result: AttemptResult | null | undefined): boolean {
  return !!result && result.status === 'SUBMITTED' && (result.grading?.pending ?? 0) > 0;
}

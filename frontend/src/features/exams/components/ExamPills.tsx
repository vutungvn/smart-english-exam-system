import { cn } from '@/lib/utils';
import { EXAM_STATUS_META, EXAM_TYPE_META } from '../exam-meta';
import type { ExamStatus, ScoringScale } from '@/api/generated';
import { useTranslation } from '@/i18n';

const pillBase =
  'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap';

export function ExamTypePill({ scale }: { scale: ScoringScale }) {
  const { t } = useTranslation();
  const meta = EXAM_TYPE_META[scale];
  return <span className={cn(pillBase, meta.pill)}>{t(meta.label)}</span>;
}

export function ExamStatusPill({ status }: { status: ExamStatus }) {
  const { t } = useTranslation();
  const meta = EXAM_STATUS_META[status];
  return <span className={cn(pillBase, meta.pill)}>{t(meta.label)}</span>;
}

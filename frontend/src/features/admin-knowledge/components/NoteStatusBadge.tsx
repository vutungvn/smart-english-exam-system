import { LoaderCircle } from 'lucide-react';
import type { KnowledgeNoteStatus } from '@/api/generated';
import { cn } from '@/lib/utils';
import { STATUS_META } from '../labels';
import { useTranslation } from '@/i18n';

export function NoteStatusBadge({ status }: { status: KnowledgeNoteStatus }) {
  const { t } = useTranslation();
  const { label, hint, pill } = STATUS_META[status];
  return (
    <span
      title={t(hint)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        pill,
      )}
    >
      {status === 'PROCESSING' && (
        <LoaderCircle aria-hidden className="size-3 animate-spin motion-reduce:animate-none" />
      )}
      {t(label)}
    </span>
  );
}

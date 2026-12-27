import { Link } from 'react-router';
import { DropdownMenu } from 'radix-ui';
import { Eye, EyeOff, MoreVertical, Pencil, RotateCw, Trash2 } from 'lucide-react';
import type { KnowledgeNoteItem } from '@/api/generated';
import { formatDateTime } from '@/features/profile/format';
import { cn } from '@/lib/utils';
import { CATEGORY_LABELS, notePath, scopeLabel } from '../labels';
import { NoteStatusBadge } from './NoteStatusBadge';
import { useTranslation } from '@/i18n';

export type NoteAction = 'toggle' | 'retry' | 'delete';

const menuItem =
  'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground outline-none select-none data-highlighted:bg-accent';

interface NoteListProps {
  notes: KnowledgeNoteItem[];
  fetching: boolean;
  onAction: (action: NoteAction, note: KnowledgeNoteItem) => void;
}

export function NoteList({ notes, fetching, onAction }: NoteListProps) {
  const { t } = useTranslation();
  return (
    <ul
      aria-busy={fetching}
      className={cn('divide-y divide-border transition-opacity', fetching && 'opacity-60')}
    >
      {notes.map((note) => (
        <li
          key={note.id}
          className="relative flex items-center gap-3 px-5 py-4 transition-colors hover:bg-surface-low"
        >
          <div className="min-w-0 flex-1">
            {/* after:absolute: cả dòng bấm được, menu ⋯ nằm trên lớp này */}
            <Link
              to={notePath(note.id)}
              className="font-semibold text-foreground outline-none after:absolute after:inset-0 hover:text-brand focus-visible:underline"
            >
              {note.title}
            </Link>
            <p className="mt-1 text-xs text-muted-foreground">
              {t(CATEGORY_LABELS[note.category])} · {scopeLabel(note.skill, note.part)}
              <span className="max-sm:hidden">
                {' '}
                {t('· Sửa {{updatedAt}}', { updatedAt: formatDateTime(note.updatedAt) })}
              </span>
            </p>
            <div className="mt-2 sm:hidden">
              <NoteStatusBadge status={note.status} />
            </div>
          </div>
          <div className="max-sm:hidden">
            <NoteStatusBadge status={note.status} />
          </div>
          <div className="relative z-10">
            <NoteMenu note={note} onAction={onAction} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function NoteMenu({
  note,
  onAction,
}: {
  note: KnowledgeNoteItem;
  onAction: NoteListProps['onAction'];
}) {
  const { t } = useTranslation();
  const ToggleIcon = note.isActive ? EyeOff : Eye;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={t('Thao tác với {{title}}', { title: note.title })}
        className="flex size-10 items-center justify-center rounded-lg text-subtle transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-primary/30 data-[state=open]:bg-accent"
      >
        <MoreVertical className="size-4" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={16}
          className="z-50 w-48 rounded-xl border border-border bg-card p-1.5 shadow-xl shadow-navy/10 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <DropdownMenu.Item asChild>
            <Link to={notePath(note.id)} className={menuItem}>
              <Pencil className="size-4 text-subtle" />
              {t('Xem, sửa')}
            </Link>
          </DropdownMenu.Item>
          {note.status === 'FAILED' && (
            <DropdownMenu.Item onSelect={() => onAction('retry', note)} className={menuItem}>
              <RotateCw className="size-4 text-subtle" />
              {t('Thử lại')}
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item onSelect={() => onAction('toggle', note)} className={menuItem}>
            <ToggleIcon className="size-4 text-subtle" />
            {note.isActive ? t('Tắt') : t('Bật lại')}
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item
            onSelect={() => onAction('delete', note)}
            className={cn(menuItem, 'text-destructive data-highlighted:bg-danger-soft')}
          >
            <Trash2 className="size-4" />
            {t('Xóa')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function NoteListSkeleton() {
  return (
    <div aria-hidden className="divide-y divide-border">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-5">
          <div className="h-5 w-1/2 animate-pulse rounded bg-border/60" />
          <div className="ml-auto h-5 w-24 animate-pulse rounded bg-border/60" />
        </div>
      ))}
    </div>
  );
}

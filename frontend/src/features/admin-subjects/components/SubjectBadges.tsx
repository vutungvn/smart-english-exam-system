import { ShieldCheck } from 'lucide-react';
import type { SubjectCategory } from '@/api/generated';
import { cn } from '@/lib/utils';
import { CATEGORY_META } from '../labels';
import { useTranslation } from '@/i18n';

const pillBase =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap';

export function CategoryBadge({ category }: { category: SubjectCategory }) {
  const meta = CATEGORY_META[category];
  return <span className={cn(pillBase, meta.pill)}>{meta.label}</span>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        pillBase,
        active ? 'bg-success-soft text-success' : 'bg-background text-muted-foreground',
      )}
    >
      <span
        aria-hidden
        className={cn('size-1.5 rounded-full', active ? 'bg-skill-listening' : 'bg-subtle')}
      />
      {active ? t('Đang dùng') : t('Đang ẩn')}
    </span>
  );
}

export function ProtectedBadge() {
  const { t } = useTranslation();
  return (
    <span
      title={t('Chương trình hệ thống: không ẩn, không xóa được')}
      className={cn(pillBase, 'bg-warning-soft text-on-warning-soft')}
    >
      <ShieldCheck className="size-3.5" />
      {t('Hệ thống')}
    </span>
  );
}

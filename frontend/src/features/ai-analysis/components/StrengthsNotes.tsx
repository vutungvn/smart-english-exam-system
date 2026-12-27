import { Award, Lightbulb } from 'lucide-react';
import type { AbilityItemView } from '@/api/generated';
import { SkillPill } from '@/features/question-bank/components/Pills';
import { formatPercent } from '@/features/progress/progress-meta';
import { useTranslation } from '@/i18n';

/** Lưu ý nổi bật: bỏ trống nhiều, hổng kiến thức nền. Không có thì không hiện */
export function NotesCard({ notes }: { notes: string[] }) {
  const { t } = useTranslation();
  if (notes.length === 0) return null;
  return (
    <section
      aria-label={t('Lưu ý')}
      className="rounded-3xl border border-warning/40 bg-warning-soft p-5 text-on-warning-soft sm:p-6"
    >
      <h2 className="flex items-center gap-2 font-bold">
        <Lightbulb className="size-5" />
        {t('Lưu ý')}
      </h2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
        {notes.map((note) => (
          <li key={note} className="wrap-break-word">
            {note}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Điểm mạnh: câu ghi nhận (nếu có nhận xét) và các mục mạnh. Không có mục nào thì không hiện */
export function StrengthsCard({ items, text }: { items: AbilityItemView[]; text: string }) {
  const { t } = useTranslation();
  if (items.length === 0 && !text) return null;
  return (
    <section aria-labelledby="strengths-title" className="surface-card p-5 sm:p-6">
      <h2
        id="strengths-title"
        className="flex items-center gap-3 text-lg font-bold text-foreground"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
          <Award className="size-5" />
        </span>
        {t('Điểm mạnh')}
      </h2>
      {text && (
        <p className="mt-3 text-sm leading-relaxed wrap-break-word text-foreground">{text}</p>
      )}
      {items.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {items.map((item) => (
            <li
              key={`${item.kind}-${item.skill}-${item.topicId ?? item.criterion ?? item.part}`}
              className="flex items-center gap-2 rounded-2xl bg-surface-low px-3 py-2 text-sm"
            >
              <SkillPill skill={item.skill} />
              <span className="font-medium text-foreground">{item.name}</span>
              <span className="font-bold text-success tabular-nums">
                {formatPercent(item.rate)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

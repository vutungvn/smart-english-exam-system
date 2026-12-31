import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import type { TeacherBankPart } from '@/api/generated';
import { formatNumber } from '@/features/admin/dashboard-meta';
import { QUESTION_LIST_PATH } from '@/features/question-bank/paths';
import { findPartRule, SKILL_META, SKILLS } from '@/features/question-bank/toeic';
import { cn } from '@/lib/utils';
import { OverviewCard } from './OverviewCard';
import { useTranslation } from '@/i18n';

/** Số câu ghép đề được của từng Part so với số câu một đề TOEIC đầy đủ cần */
export function BankCoverageCard({ bank }: { bank: TeacherBankPart[] }) {
  const { t } = useTranslation();
  const missing = bank.filter((item) => item.available < item.required).length;
  return (
    <OverviewCard
      id="bank-coverage"
      title={t('Độ phủ ngân hàng câu hỏi')}
      hint={
        missing > 0
          ? t('{{missing}} Part chưa đủ câu để ghép một đề đầy đủ', { missing })
          : t('Mọi Part đều đủ câu để ghép ít nhất một đề đầy đủ')
      }
    >
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {SKILLS.map((skill) => (
          <div key={skill} className="min-w-0">
            <h3
              className={cn(
                'inline-block rounded-full px-3 py-1 text-xs font-semibold',
                SKILL_META[skill].pill,
              )}
            >
              {SKILL_META[skill].label}
            </h3>
            <ul className="mt-2 space-y-1">
              {bank
                .filter((item) => item.skill === skill)
                .map((item) => (
                  <PartRow key={item.part} item={item} />
                ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-5 text-xs text-muted-foreground">
        {t('Tính trên ngân hàng chung của mọi giáo viên, chỉ gồm câu đang dùng và nhóm đủ câu.')}
      </p>
    </OverviewCard>
  );
}

function PartRow({ item }: { item: TeacherBankPart }) {
  const { t } = useTranslation();
  const { skill, part, available, required, mine } = item;
  const short = available < required;
  return (
    <li>
      <Link
        to={`${QUESTION_LIST_PATH}?skill=${skill}&part=${part}&status=ACTIVE`}
        title={findPartRule(skill, part)?.name}
        className="-mx-2 block rounded-xl px-2 py-2 transition-colors hover:bg-accent/50"
      >
        <span className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold text-foreground">Part {part}</span>
          <span className="text-muted-foreground tabular-nums">
            <span className={cn('font-bold', short ? 'text-destructive' : 'text-foreground')}>
              {formatNumber(available)}
            </span>
            {` ${t('câu · cần {{required}}', { required })}`}
          </span>
        </span>
        <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-border/60">
          <span
            className={cn(
              'block h-full rounded-full',
              short ? 'bg-destructive' : SKILL_META[skill].dot,
            )}
            style={{ width: `${Math.min(100, (available / required) * 100)}%` }}
          />
        </span>
        <span className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          {t('{{mine}} câu của bạn', { mine: formatNumber(mine) })}
          {short && (
            <span className="flex items-center gap-1 font-semibold text-destructive">
              <TriangleAlert className="size-3" aria-hidden />
              {t('Thiếu {{required}}', { required: formatNumber(required - available) })}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

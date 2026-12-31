import { ArrowRight, ClipboardCheck, FilePen, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import type { TeacherDashboardOverview } from '@/api/generated';
import { formatNumber } from '@/features/admin/dashboard-meta';
import { EXAM_LIST_PATH } from '@/features/exams/paths';
import { GRADING_PATH } from '@/features/grading/grading-meta';
import { useTranslation } from '@/i18n';

interface TodoItem {
  to: string;
  icon: LucideIcon;
  title: string;
  hint: string;
}

/** Việc đang chờ giáo viên xử lý; không còn việc nào thì ẩn cả khối */
export function TodoSection({ overview }: { overview: TeacherDashboardOverview }) {
  const { t } = useTranslation();
  const waiting = overview.grading?.waiting ?? 0;
  const drafts = overview.exam?.exams.draft ?? 0;
  const items: TodoItem[] = [
    ...(waiting > 0
      ? [
          {
            to: GRADING_PATH,
            icon: ClipboardCheck,
            title: t('{{waiting}} câu Speaking/Writing chờ chấm', {
              waiting: formatNumber(waiting),
            }),
            hint: t('AI chấm lỗi hoặc học viên yêu cầu, tính cả đề của giáo viên khác'),
          },
        ]
      : []),
    ...(drafts > 0
      ? [
          {
            to: `${EXAM_LIST_PATH}?status=DRAFT`,
            icon: FilePen,
            title: t('{{drafts}} đề thi còn là bản nháp', { drafts: formatNumber(drafts) }),
            hint: t('Hoàn thiện và xuất bản để học viên làm được'),
          },
        ]
      : []),
  ];
  if (items.length === 0) return null;

  return (
    <section aria-label={t('Việc cần làm')}>
      <ul className="grid grid-cols-1 gap-4 lg:auto-cols-fr lg:grid-flow-col">
        {items.map(({ to, icon: Icon, title, hint }) => (
          <li key={to}>
            <Link
              to={to}
              className="group flex h-full items-center gap-4 rounded-3xl border border-warning/40 bg-warning-soft p-4 transition-colors hover:border-warning sm:p-5"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-warning/20 text-on-warning-soft">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-foreground">{title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-on-warning-soft transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

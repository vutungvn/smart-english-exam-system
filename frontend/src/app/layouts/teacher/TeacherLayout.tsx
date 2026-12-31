import { Link } from 'react-router';
import {
  ChartColumn,
  ChevronRight,
  ClipboardCheck,
  FileText,
  FileUp,
  Layers,
  LayoutDashboard,
  ListChecks,
} from 'lucide-react';
import { PERMISSION, useHasPermission } from '@/features/auth/permissions';
import { useMyBankCounts } from '@/features/question-bank/hooks/use-question-counts';
import { AppShell, type SidebarSlotProps } from '../shared/AppShell';
import { AppSidebar, type SidebarSection } from '../shared/AppSidebar';
import { AppTopbar } from '../shared/AppTopbar';
import type { SearchTarget } from '../shared/TopbarSearch';
import { msg, useTranslation } from '@/i18n';

const SECTIONS: SidebarSection[] = [
  [
    { to: '/teacher', label: msg('Tổng quan'), icon: LayoutDashboard, end: true },
    {
      to: '/teacher/questions',
      label: msg('Ngân hàng câu hỏi'),
      icon: ListChecks,
      permission: PERMISSION.QUESTION_VIEW,
    },
    {
      to: '/teacher/question-groups',
      label: msg('Nhóm câu hỏi'),
      icon: Layers,
      permission: PERMISSION.QUESTION_VIEW,
    },
    {
      to: '/teacher/import',
      label: msg('Nhập từ tệp'),
      icon: FileUp,
      permission: PERMISSION.QUESTION_CREATE,
    },
    {
      to: '/teacher/exams',
      label: msg('Đề thi'),
      icon: FileText,
      permission: PERMISSION.EXAM_VIEW,
    },
    {
      to: '/teacher/assessments',
      label: msg('Chấm lại bài'),
      icon: ClipboardCheck,
      permission: PERMISSION.GRADING_VIEW,
    },
    {
      to: '/teacher/assessments/agreement',
      label: msg('Độ lệch AI chấm'),
      icon: ChartColumn,
      permission: PERMISSION.GRADING_VIEW,
    },
  ],
];

const SEARCH_TARGETS: SearchTarget[] = [
  {
    to: '/teacher/questions',
    noun: msg('câu hỏi'),
    label: msg('Ngân hàng câu hỏi'),
    hint: msg('Theo nội dung câu hỏi'),
    icon: ListChecks,
    permission: PERMISSION.QUESTION_VIEW,
  },
  {
    to: '/teacher/exams',
    noun: msg('đề thi'),
    label: msg('Đề thi'),
    hint: msg('Theo tên đề'),
    icon: FileText,
    permission: PERMISSION.EXAM_VIEW,
  },
];

// Khung khu vực giáo viên `/teacher/*`
export function TeacherLayout() {
  const { t } = useTranslation();
  return (
    <AppShell
      ariaLabel={t('Menu giáo viên')}
      renderSidebar={(props) => <TeacherSidebar {...props} />}
      renderTopbar={(onOpenSidebar) => (
        <AppTopbar
          homePath="/teacher"
          searchTargets={SEARCH_TARGETS}
          onOpenSidebar={onOpenSidebar}
        />
      )}
    />
  );
}

function TeacherSidebar(props: SidebarSlotProps) {
  const { t } = useTranslation();
  // Thẻ số câu gọi danh sách câu hỏi: không có quyền xem thì ẩn luôn
  const canViewQuestions = useHasPermission(PERMISSION.QUESTION_VIEW);
  return (
    <AppSidebar
      {...props}
      homePath="/teacher"
      subtitle={t('Khu vực giáo viên')}
      ariaLabel={t('Khu vực giáo viên')}
      sections={SECTIONS}
      footer={canViewQuestions ? <MyBankCard onNavigate={props.onNavigate} /> : undefined}
    />
  );
}

function MyBankCard({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { questions, groups } = useMyBankCounts();
  const canCreate = useHasPermission(PERMISSION.QUESTION_CREATE);

  return (
    <div className="rounded-3xl bg-navy-surface p-4">
      <p className="text-sm font-semibold text-white">{t('Ngân hàng của bạn')}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        {[
          { label: t('Câu hỏi'), value: questions },
          { label: t('Nhóm câu'), value: groups },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl bg-navy px-3 py-2">
            <dt className="text-xs text-navy-muted">{label}</dt>
            <dd className="text-lg font-bold text-white tabular-nums">{value ?? '–'}</dd>
          </div>
        ))}
      </dl>
      {canCreate && (
        <Link
          to="/teacher/questions/new"
          onClick={onNavigate}
          className="mt-3 flex items-center justify-between text-xs font-semibold text-highlight hover:underline"
        >
          {t('Tạo câu hỏi mới')}
          <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

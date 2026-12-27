import { Link } from 'react-router';
import {
  Bot,
  BrainCircuit,
  ChartNoAxesColumn,
  ChevronRight,
  CircleCheck,
  FileText,
  House,
  Target,
} from 'lucide-react';
import { useGetProfileQuery } from '@/api/generated';
import { PERMISSION } from '@/features/auth/permissions';
import { AppSidebar, type SidebarSection } from '../shared/AppSidebar';
import type { SidebarSlotProps } from '../shared/AppShell';
import { msg, useTranslation } from '@/i18n';

const SECTIONS: SidebarSection[] = [
  [
    { to: '/app', label: msg('Trang chủ'), icon: House, end: true },
    {
      to: '/app/exams',
      label: msg('Luyện đề thi'),
      icon: FileText,
      permission: PERMISSION.ATTEMPT_VIEW,
    },
    {
      to: '/app/results',
      label: msg('Kết quả & xem lại'),
      icon: CircleCheck,
      permission: PERMISSION.RESULT_VIEW,
    },
    {
      to: '/app/progress',
      label: msg('Tiến độ học tập'),
      icon: ChartNoAxesColumn,
      permission: PERMISSION.RESULT_VIEW,
    },
    {
      to: '/app/ai-analysis',
      label: msg('Phân tích AI'),
      icon: BrainCircuit,
      permission: PERMISSION.AI_ANALYSIS_VIEW,
    },
    {
      to: '/app/assistant',
      label: msg('Trợ giảng AI'),
      icon: Bot,
      badge: 'AI',
      badgeTone: 'ai',
      permission: PERMISSION.AI_CHAT_VIEW,
    },
  ],
];

export function StudentSidebar(props: SidebarSlotProps) {
  const { t } = useTranslation();
  return (
    <AppSidebar
      {...props}
      homePath="/app"
      ariaLabel={t('Khu vực học viên')}
      sections={SECTIONS}
      footer={<TargetScoreCard onNavigate={props.onNavigate} />}
    />
  );
}

function TargetScoreCard({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  // Dùng chung cache với trang Hồ sơ: lưu mục tiêu xong (tag Me) thì thẻ này cập nhật theo
  const { data } = useGetProfileQuery();
  const targetScore = data?.data.student?.targetScore ?? null;
  const currentScore = data?.data.student?.currentScore ?? null;
  const progress =
    targetScore && currentScore !== null
      ? Math.min(100, Math.round((currentScore / targetScore) * 100))
      : 0;

  return (
    <div className="rounded-3xl bg-navy-surface p-5">
      <div className="flex items-center justify-between gap-2 text-sm text-navy-muted">
        {t('Mục tiêu của bạn')}
        <Target aria-hidden className="size-4 text-highlight" />
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-xl font-bold text-white tabular-nums">
          {targetScore ? t('{{targetScore}}+ điểm', { targetScore }) : t('Chưa đặt')}
        </span>
        {targetScore !== null && (
          <span className="text-xs font-semibold text-highlight tabular-nums">{progress}%</span>
        )}
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-navy">
        <div className="h-full rounded-full bg-highlight" style={{ width: `${progress}%` }} />
      </div>
      <Link
        to="/app/profile"
        onClick={onNavigate}
        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-navy-muted hover:text-white"
      >
        {targetScore ? t('Chỉnh mục tiêu') : t('Đặt mục tiêu ngay')}
        <ChevronRight className="size-4" />
      </Link>
    </div>
  );
}

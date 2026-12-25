import { CircleCheckBig, ClipboardList, FileText, Users } from 'lucide-react';
import type { TeacherExamOverview } from '@/api/generated';
import { StatCard } from '@/features/admin/components/StatCard';
import { formatNumber, formatPercent } from '@/features/admin/dashboard-meta';

/** Số liệu các đề do giáo viên soạn: số đề là hiện tại, ba thẻ còn lại tính trong kỳ */
export function ExamStatCards({ exam }: { exam: TeacherExamOverview }) {
  const { exams, attempts } = exam;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title="Đề đã xuất bản"
        icon={FileText}
        tone="bg-skill-speaking-soft text-skill-speaking"
        value={formatNumber(exams.published)}
        caption={`${formatNumber(exams.draft)} bản nháp · ${formatNumber(exams.unpublished)} đã gỡ`}
      />
      <StatCard
        title="Lượt làm bài"
        icon={ClipboardList}
        tone="bg-accent text-primary"
        value={formatNumber(attempts.started)}
        caption="lượt bắt đầu trong kỳ"
      />
      <StatCard
        title="Học viên"
        icon={Users}
        tone="bg-warning-soft text-on-warning-soft"
        value={formatNumber(attempts.students)}
        caption="người làm đề của bạn trong kỳ"
      />
      <StatCard
        title="Tỉ lệ hoàn thành"
        icon={CircleCheckBig}
        tone="bg-success-soft text-success"
        value={formatPercent(attempts.completionRate)}
        caption={
          attempts.started > 0
            ? `${formatNumber(attempts.completed)}/${formatNumber(attempts.started)} lượt đã nộp bài`
            : 'Chưa có lượt làm bài'
        }
      />
    </div>
  );
}

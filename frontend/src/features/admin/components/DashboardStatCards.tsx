import { ClipboardCheck, FileText, Sparkles, TriangleAlert, Users } from 'lucide-react';
import type { DashboardOverview, DashboardUsersByRole } from '@/api/generated';
import { cn } from '@/lib/utils';
import { formatNumber, formatPercent } from '../dashboard-meta';
import { StatCard, StatCardSkeleton, StatRow } from './StatCard';
import { msg, useTranslation, type Msg } from '@/i18n';

/**
 * Màu từng vai trò trên thanh tỉ lệ. Thứ tự đoạn cố định để xanh và tím không đứng cạnh nhau
 * (người mù màu đỏ khó phân biệt, đã kiểm tra bằng validate_palette của skill dataviz); hổ phách
 * tương phản thấp với nền trắng nên luôn kèm nhãn và số ở chú thích bên dưới
 */
const ROLE_SEGMENTS: { role: keyof DashboardUsersByRole; label: Msg; color: string }[] = [
  { role: 'STUDENT', label: msg('Học viên'), color: 'var(--chart-primary)' },
  { role: 'ADMIN', label: msg('Quản trị viên'), color: 'var(--warning)' },
  { role: 'TEACHER', label: msg('Giáo viên'), color: 'var(--skill-speaking)' },
];

/** Tỉ lệ lỗi AI vượt mức này thì đánh dấu cảnh báo */
const AI_FAILURE_WARN = 5;

export function DashboardStatCards({ overview }: { overview: DashboardOverview }) {
  const { t } = useTranslation();
  const { users, attempts, content, ai, access } = overview;
  const aiWarning = (ai.failureRate ?? 0) > AI_FAILURE_WARN;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title={t('Người dùng')}
        icon={Users}
        tone="bg-accent text-primary"
        value={formatNumber(users.total)}
        caption={t('+{{newInRange}} tài khoản mới trong kỳ', {
          newInRange: formatNumber(users.newInRange),
        })}
      >
        <RoleBar byRole={users.byRole} total={users.total} />
        <StatRow
          label={t('Đăng nhập trong kỳ')}
          value={t('{{activeUsers}} người · {{logins}} lượt', {
            activeUsers: formatNumber(access.activeUsers),
            logins: formatNumber(access.logins),
          })}
        />
        {users.locked > 0 && (
          <StatRow label={t('Đang bị khóa')} value={formatNumber(users.locked)} />
        )}
      </StatCard>

      <StatCard
        title={t('Lượt làm bài')}
        icon={ClipboardCheck}
        tone="bg-success-soft text-success"
        value={formatNumber(attempts.started)}
        caption={t('lượt bắt đầu trong kỳ')}
      >
        <StatRow label={t('Đã nộp bài')} value={formatNumber(attempts.completed)} />
        <StatRow label={t('Tỉ lệ hoàn thành')} value={formatPercent(attempts.completionRate)} />
        <StatRow
          label={t('Điểm TB TOEIC LR')}
          value={
            attempts.averageToeicScore === null ? t('Chưa có') : `${attempts.averageToeicScore}/990`
          }
        />
      </StatCard>

      <StatCard
        title={t('Đề thi & câu hỏi')}
        icon={FileText}
        tone="bg-skill-speaking-soft text-skill-speaking"
        value={formatNumber(content.exams.published)}
        caption={t('đề thi đang xuất bản')}
      >
        <StatRow label={t('Đề nháp')} value={formatNumber(content.exams.draft)} />
        <StatRow label={t('Đề đã gỡ xuất bản')} value={formatNumber(content.exams.unpublished)} />
        <StatRow
          label={t('Câu hỏi đang dùng')}
          value={`${formatNumber(content.questions.active)}/${formatNumber(content.questions.total)}`}
        />
      </StatCard>

      <StatCard
        title={t('Lượt gọi AI')}
        icon={Sparkles}
        tone="bg-warning-soft text-on-warning-soft"
        value={formatNumber(ai.calls)}
        caption={t('lượt trong kỳ')}
      >
        <StatRow
          label={
            <span className={cn('flex items-center gap-1.5', aiWarning && 'text-destructive')}>
              {aiWarning && <TriangleAlert className="size-3.5" aria-hidden />}
              {aiWarning ? t('Lỗi (cao)') : t('Lỗi')}
            </span>
          }
          value={`${formatNumber(ai.failed)} (${formatPercent(ai.failureRate)})`}
        />
        <StatRow label={t('Token đầu vào')} value={formatNumber(ai.inputTokens)} />
        <StatRow label={t('Token đầu ra')} value={formatNumber(ai.outputTokens)} />
      </StatCard>
    </div>
  );
}

/** Thanh tỉ lệ người dùng theo vai trò, chú thích có nhãn và số (không dựa riêng vào màu) */
function RoleBar({ byRole, total }: { byRole: DashboardUsersByRole; total: number }) {
  const { t } = useTranslation();
  const segments = ROLE_SEGMENTS.filter(({ role }) => byRole[role] > 0);
  return (
    <div className="space-y-2">
      {total > 0 && (
        <div
          role="img"
          aria-label={ROLE_SEGMENTS.map(({ role, label }) => `${t(label)} ${byRole[role]}`).join(
            ', ',
          )}
          // Khoảng hở 2px giữa các đoạn để các màu không dính vào nhau
          className="flex h-2 gap-0.5"
        >
          {segments.map(({ role, color }) => (
            <span
              key={role}
              className="min-w-1 rounded-full"
              style={{ flexGrow: byRole[role], backgroundColor: color }}
            />
          ))}
        </div>
      )}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {ROLE_SEGMENTS.map(({ role, label, color }) => (
          <li key={role} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
            {t(label)}
            <span className="font-semibold text-foreground tabular-nums">
              {formatNumber(byRole[role])}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DashboardStatCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <StatCardSkeleton key={index} />
      ))}
    </div>
  );
}

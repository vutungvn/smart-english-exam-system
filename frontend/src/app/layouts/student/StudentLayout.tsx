import { FileText } from 'lucide-react';
import { PERMISSION } from '@/features/auth/permissions';
import { AppShell } from '../shared/AppShell';
import { AppTopbar } from '../shared/AppTopbar';
import type { SearchTarget } from '../shared/TopbarSearch';
import { AiAssistantFab } from './AiAssistantFab';
import { StudentSidebar } from './StudentSidebar';

const SEARCH_TARGETS: SearchTarget[] = [
  {
    to: '/app/exams',
    noun: 'đề thi',
    label: 'Luyện đề thi',
    hint: 'Theo tên đề',
    icon: FileText,
    permission: PERMISSION.ATTEMPT_VIEW,
  },
];

// Khung khu vực học viên `/app/*`
export function StudentLayout() {
  return (
    <AppShell
      ariaLabel="Menu học viên"
      renderSidebar={(props) => <StudentSidebar {...props} />}
      renderTopbar={(onOpenSidebar) => (
        <AppTopbar homePath="/app" searchTargets={SEARCH_TARGETS} onOpenSidebar={onOpenSidebar} />
      )}
      // pb chừa chỗ cho nút trợ giảng AI nổi ở góc dưới
      mainClassName="pb-28"
    >
      <AiAssistantFab />
    </AppShell>
  );
}

import { FileText } from 'lucide-react';
import { useLocation } from 'react-router';
import { AssistantPanel } from '@/features/ai-chat/AssistantPanel';
import { ASSISTANT_PATH } from '@/features/ai-chat/chat-meta';
import { PERMISSION, useHasPermission } from '@/features/auth/permissions';
import { AppShell } from '../shared/AppShell';
import { AppTopbar } from '../shared/AppTopbar';
import type { SearchTarget } from '../shared/TopbarSearch';
import { AiAssistantFab } from './AiAssistantFab';
import { StudentSidebar } from './StudentSidebar';
import { msg, useTranslation } from '@/i18n';

const SEARCH_TARGETS: SearchTarget[] = [
  {
    to: '/app/exams',
    noun: msg('đề thi'),
    label: msg('Luyện đề thi'),
    hint: msg('Theo tên đề'),
    icon: FileText,
    permission: PERMISSION.ATTEMPT_VIEW,
  },
];

// Khung khu vực học viên `/app/*`
export function StudentLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const canChat = useHasPermission(PERMISSION.AI_CHAT_VIEW);
  // Trang trợ giảng đã là khung chat đầy đủ: không cần robot và khung nổi
  const onAssistantPage = pathname === ASSISTANT_PATH || pathname.startsWith(`${ASSISTANT_PATH}/`);
  return (
    <AppShell
      ariaLabel={t('Menu học viên')}
      renderSidebar={(props) => <StudentSidebar {...props} />}
      renderTopbar={(onOpenSidebar) => (
        <AppTopbar homePath="/app" searchTargets={SEARCH_TARGETS} onOpenSidebar={onOpenSidebar} />
      )}
      // pb chừa chỗ cho nút trợ giảng AI nổi ở góc dưới
      mainClassName={canChat && !onAssistantPage ? 'pb-28' : 'pb-4'}
    >
      {canChat && !onAssistantPage && <AiAssistantFab />}
      {canChat && <AssistantPanel hidden={onAssistantPage} />}
    </AppShell>
  );
}

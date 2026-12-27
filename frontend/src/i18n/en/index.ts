import { admin } from './admin';
import { adminAi } from './admin-ai';
import { adminAuditLogs } from './admin-audit-logs';
import { adminKnowledge } from './admin-knowledge';
import { adminReports } from './admin-reports';
import { adminRoles } from './admin-roles';
import { adminSettings } from './admin-settings';
import { adminSubjects } from './admin-subjects';
import { adminTeacherApplications } from './admin-teacher-applications';
import { adminUsers } from './admin-users';
import { aiAnalysis } from './ai-analysis';
import { aiChat } from './ai-chat';
import { aiPractice } from './ai-practice';
import { auth } from './auth';
import { common } from './common';
import { dashboard } from './dashboard';
import { exams } from './exams';
import { grading } from './grading';
import { landing } from './landing';
import { notifications } from './notifications';
import { practice } from './practice';
import { profile } from './profile';
import { progress } from './progress';
import { questionBank } from './question-bank';
import { questionImport } from './question-import';
import { server } from './server';
import { teacherApplication } from './teacher-application';
import { teacherDashboard } from './teacher-dashboard';

/** Từ điển tiếng Anh, chia tệp theo feature chứa câu đó lần đầu. Khóa là câu tiếng Việt trong code */
export const en: Record<string, string> = {
  ...admin,
  ...adminAi,
  ...adminAuditLogs,
  ...adminKnowledge,
  ...adminReports,
  ...adminRoles,
  ...adminSettings,
  ...adminSubjects,
  ...adminTeacherApplications,
  ...adminUsers,
  ...aiAnalysis,
  ...aiChat,
  ...aiPractice,
  ...auth,
  ...common,
  ...dashboard,
  ...exams,
  ...grading,
  ...landing,
  ...notifications,
  ...practice,
  ...profile,
  ...progress,
  ...questionBank,
  ...questionImport,
  ...server,
  ...teacherApplication,
  ...teacherDashboard,
};

export { SERVER_ERRORS } from './server-errors';

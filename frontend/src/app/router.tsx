import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { ComingSoonPage } from '@/components/ComingSoonPage';
import { ADMIN_HOME, ADMIN_PLACEHOLDERS, adminNavItem } from '@/features/admin/admin-nav';
import { AdminOverviewPage } from '@/features/admin/pages/AdminOverviewPage';
import { AdminSubjectDetailPage } from '@/features/admin-subjects/pages/AdminSubjectDetailPage';
import { AdminSubjectsPage } from '@/features/admin-subjects/pages/AdminSubjectsPage';
import { AdminSettingsPage } from '@/features/admin-settings/pages/AdminSettingsPage';
import { AdminRolesPage } from '@/features/admin-roles/pages/AdminRolesPage';
import { AdminAuditLogsPage } from '@/features/admin-audit-logs/pages/AdminAuditLogsPage';
import { AdminTeacherApplicationDetailPage } from '@/features/admin-teacher-applications/pages/AdminTeacherApplicationDetailPage';
import { AdminTeacherApplicationsPage } from '@/features/admin-teacher-applications/pages/AdminTeacherApplicationsPage';
import { AdminUserDetailPage } from '@/features/admin-users/pages/AdminUserDetailPage';
import { AdminUsersPage } from '@/features/admin-users/pages/AdminUsersPage';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { CheckEmailPage } from '@/features/auth/pages/CheckEmailPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage';
import { TEACHER_APPLICATION_PATH } from '@/features/auth/home-path';
import { LandingPage } from '@/features/landing/LandingPage';
import { TeacherApplicationPage } from '@/features/teacher-application/pages/TeacherApplicationPage';
import { ChangePasswordPage } from '@/features/profile/ChangePasswordPage';
import { ExamBuilderPage } from '@/features/exams/pages/ExamBuilderPage';
import { ExamPreviewPage } from '@/features/exams/pages/ExamPreviewPage';
import { ExamsPage } from '@/features/exams/pages/ExamsPage';
import { AgreementPage } from '@/features/grading/pages/AgreementPage';
import { GradingDetailPage } from '@/features/grading/pages/GradingDetailPage';
import { GradingQueuePage } from '@/features/grading/pages/GradingQueuePage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { AttemptPage } from '@/features/practice/pages/AttemptPage';
import { AttemptResultPage } from '@/features/practice/pages/AttemptResultPage';
import { AttemptReviewPage } from '@/features/practice/pages/AttemptReviewPage';
import { AttemptHistoryPage } from '@/features/practice/pages/AttemptHistoryPage';
import { ProgressPage } from '@/features/progress/pages/ProgressPage';
import { PracticeExamDetailPage } from '@/features/practice/pages/PracticeExamDetailPage';
import { PracticeExamsPage } from '@/features/practice/pages/PracticeExamsPage';
import { QuestionBankPage } from '@/features/question-bank/pages/QuestionBankPage';
import { QuestionFormPage } from '@/features/question-bank/pages/QuestionFormPage';
import { QuestionGroupDetailPage } from '@/features/question-bank/pages/QuestionGroupDetailPage';
import { QuestionGroupFormPage } from '@/features/question-bank/pages/QuestionGroupFormPage';
import { QuestionGroupsPage } from '@/features/question-bank/pages/QuestionGroupsPage';
import { QuestionImportPage } from '@/features/question-import/pages/QuestionImportPage';
import { GuestOnly } from './guards/GuestOnly';
import { RequireAuth } from './guards/RequireAuth';
import { RequireRole } from './guards/RequireRole';
import { RequirePermission } from './guards/RequirePermission';
import { PERMISSION, type PermissionCode } from '@/features/auth/permissions';
import { StudentLayout } from './layouts/student/StudentLayout';
import { TeacherLayout } from './layouts/teacher/TeacherLayout';
import { AdminLayout } from './layouts/admin/AdminLayout';

// TẠM: các mục menu học viên chưa làm, hiện trang "đang phát triển" trong layout
const STUDENT_PLACEHOLDERS = [
  { path: 'ai-analysis', title: 'Phân tích AI' },
  { path: 'assistant', title: 'Trợ giảng AI' },
  { path: 'flashcards', title: 'Flashcard' },
];

/** Nhóm route cần một quyền trong ma trận quyền; thiếu quyền thì hiện trang "không có quyền" */
function withPermission(permission: PermissionCode, children: RouteObject[]): RouteObject {
  return { element: <RequirePermission permission={permission} />, children };
}

export const router = createBrowserRouter([
  // Landing mở cho mọi người; đã đăng nhập thì header đổi nút Đăng nhập/Đăng ký thành nút vào học
  { path: '/', element: <LandingPage /> },
  // Chỉ dành cho khách: đã đăng nhập thì chuyển về trang chủ theo vai trò
  {
    element: <GuestOnly />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
          { path: '/register/check-email', element: <CheckEmailPage /> },
        ],
      },
    ],
  },
  // Ai cũng vào được, kể cả khi đang đăng nhập: liên kết trong email, và Quên mật khẩu
  // (người dùng đang đăng nhập quên mật khẩu hiện tại khi muốn đổi mật khẩu)
  {
    element: <AuthLayout />,
    children: [
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/verify-email', element: <VerifyEmailPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  // Khu vực học viên: cần đăng nhập và đúng vai trò
  {
    element: <RequireAuth />,
    children: [
      {
        element: <RequireRole roles={['STUDENT']} />,
        children: [
          // Làm bài ở chế độ tập trung: không sidebar, không thanh trên của khu học viên
          withPermission(PERMISSION.ATTEMPT_VIEW, [
            { path: '/app/attempts/:id', element: <AttemptPage /> },
          ]),
          {
            path: '/app',
            element: <StudentLayout />,
            children: [
              {
                index: true,
                // Tải chậm: Recharts chỉ tải khi vào dashboard, không làm nặng landing và trang auth
                lazy: () =>
                  import('@/features/dashboard/StudentDashboardPage').then((m) => ({
                    Component: m.StudentDashboardPage,
                  })),
              },
              withPermission(PERMISSION.ATTEMPT_VIEW, [
                { path: 'exams', element: <PracticeExamsPage /> },
                { path: 'exams/:id', element: <PracticeExamDetailPage /> },
              ]),
              // Trang kết quả ngay sau khi nộp bài: không cần quyền riêng (như API của nó)
              { path: 'attempts/:id/result', element: <AttemptResultPage /> },
              withPermission(PERMISSION.RESULT_VIEW, [
                { path: 'attempts/:id/review', element: <AttemptReviewPage /> },
                { path: 'results', element: <AttemptHistoryPage /> },
                { path: 'progress', element: <ProgressPage /> },
              ]),
              { path: 'profile', element: <ProfilePage /> },
              { path: 'profile/password', element: <ChangePasswordPage /> },
              ...STUDENT_PLACEHOLDERS.map(({ path, title }) => ({
                path,
                element: <ComingSoonPage title={title} backTo="/app" />,
              })),
            ],
          },
        ],
      },
      // Trang trạng thái hồ sơ: nơi duy nhất giáo viên chưa được duyệt vào được (RequireAuth đưa về
      // đây). Nằm ngoài khu giáo viên vì chưa có quyền nào trong khu đó; giao diện như trang auth
      {
        element: <AuthLayout />,
        children: [{ path: TEACHER_APPLICATION_PATH, element: <TeacherApplicationPage /> }],
      },
      // Khu vực giáo viên
      {
        element: <RequireRole roles={['TEACHER']} />,
        children: [
          {
            path: '/teacher',
            element: <TeacherLayout />,
            children: [
              { index: true, element: <Navigate to="questions" replace /> },
              withPermission(PERMISSION.QUESTION_VIEW, [
                { path: 'questions', element: <QuestionBankPage /> },
                { path: 'questions/:id', element: <QuestionFormPage /> },
                { path: 'question-groups', element: <QuestionGroupsPage /> },
                { path: 'question-groups/:id', element: <QuestionGroupDetailPage /> },
              ]),
              withPermission(PERMISSION.QUESTION_CREATE, [
                { path: 'questions/new', element: <QuestionFormPage /> },
                { path: 'question-groups/new', element: <QuestionGroupFormPage /> },
                { path: 'import', element: <QuestionImportPage /> },
              ]),
              withPermission(PERMISSION.QUESTION_UPDATE, [
                { path: 'question-groups/:id/edit', element: <QuestionGroupFormPage /> },
              ]),
              withPermission(PERMISSION.EXAM_VIEW, [
                { path: 'exams', element: <ExamsPage /> },
                { path: 'exams/:id', element: <ExamBuilderPage /> },
                { path: 'exams/:id/preview', element: <ExamPreviewPage /> },
              ]),
              withPermission(PERMISSION.GRADING_VIEW, [
                { path: 'assessments', element: <GradingQueuePage /> },
                { path: 'assessments/agreement', element: <AgreementPage /> },
                { path: 'assessments/:answerId', element: <GradingDetailPage /> },
              ]),
              { path: 'profile', element: <ProfilePage /> },
              { path: 'profile/password', element: <ChangePasswordPage /> },
            ],
          },
        ],
      },
      // Khu vực quản trị
      {
        element: <RequireRole roles={['ADMIN']} />,
        children: [
          {
            path: ADMIN_HOME,
            element: <AdminLayout />,
            children: [
              { index: true, element: <AdminOverviewPage /> },
              { path: 'users', element: <AdminUsersPage /> },
              { path: 'users/:id', element: <AdminUserDetailPage /> },
              { path: 'teacher-applications', element: <AdminTeacherApplicationsPage /> },
              {
                path: 'teacher-applications/:id',
                element: <AdminTeacherApplicationDetailPage />,
              },
              { path: 'audit-logs', element: <AdminAuditLogsPage /> },
              { path: 'settings', element: <AdminSettingsPage /> },
              { path: 'subjects', element: <AdminSubjectsPage /> },
              { path: 'subjects/:id', element: <AdminSubjectDetailPage /> },
              { path: 'roles', element: <AdminRolesPage /> },
              { path: 'profile', element: <ProfilePage /> },
              { path: 'profile/password', element: <ChangePasswordPage /> },
              ...ADMIN_PLACEHOLDERS.map((path) => ({
                path,
                element: (
                  <ComingSoonPage
                    title={adminNavItem(path)?.label ?? 'Quản trị'}
                    backTo={ADMIN_HOME}
                  />
                ),
              })),
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

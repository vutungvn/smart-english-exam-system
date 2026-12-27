import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { ComingSoonPage } from '@/components/ComingSoonPage';
import { ADMIN_HOME, ADMIN_PLACEHOLDERS, adminNavItem } from '@/features/admin/admin-nav';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import { CheckEmailPage } from '@/features/auth/pages/CheckEmailPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage';
import { TEACHER_APPLICATION_PATH } from '@/features/auth/home-path';
import { LandingPage } from '@/features/landing/LandingPage';
import { GuestOnly } from './guards/GuestOnly';
import { RequireAuth } from './guards/RequireAuth';
import { RequireRole } from './guards/RequireRole';
import { RequirePermission } from './guards/RequirePermission';
import { PERMISSION, type PermissionCode } from '@/features/auth/permissions';
import { StudentLayout } from './layouts/student/StudentLayout';
import { TeacherLayout } from './layouts/teacher/TeacherLayout';
import { AdminLayout } from './layouts/admin/AdminLayout';
import { t } from '@/i18n';

/**
 * Tải chậm một trang: mỗi trang thành một chunk riêng, chỉ tải khi vào route đó, để bundle chính
 * (landing, trang auth) không phải kéo theo code khu học viên/giáo viên/quản trị. Dùng `...lazyPage()`
 * thay cho `element`; `name` là tên export của trang trong module, kiểm tra được kiểu
 */
function lazyPage<K extends string, M extends Record<K, ComponentType>>(
  load: () => Promise<M>,
  name: K,
): Pick<RouteObject, 'lazy'> {
  return { lazy: () => load().then((m) => ({ Component: m[name] })) };
}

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
            {
              path: '/app/attempts/:id',
              ...lazyPage(() => import('@/features/practice/pages/AttemptPage'), 'AttemptPage'),
            },
          ]),
          {
            path: '/app',
            element: <StudentLayout />,
            children: [
              {
                index: true,
                ...lazyPage(
                  () => import('@/features/dashboard/StudentDashboardPage'),
                  'StudentDashboardPage',
                ),
              },
              withPermission(PERMISSION.ATTEMPT_VIEW, [
                {
                  path: 'exams',
                  ...lazyPage(
                    () => import('@/features/practice/pages/PracticeExamsPage'),
                    'PracticeExamsPage',
                  ),
                },
                {
                  path: 'exams/:id',
                  ...lazyPage(
                    () => import('@/features/practice/pages/PracticeExamDetailPage'),
                    'PracticeExamDetailPage',
                  ),
                },
              ]),
              // Trang kết quả ngay sau khi nộp bài: không cần quyền riêng (như API của nó)
              {
                path: 'attempts/:id/result',
                ...lazyPage(
                  () => import('@/features/practice/pages/AttemptResultPage'),
                  'AttemptResultPage',
                ),
              },
              withPermission(PERMISSION.RESULT_VIEW, [
                {
                  path: 'attempts/:id/review',
                  ...lazyPage(
                    () => import('@/features/practice/pages/AttemptReviewPage'),
                    'AttemptReviewPage',
                  ),
                },
                {
                  path: 'results',
                  ...lazyPage(
                    () => import('@/features/practice/pages/AttemptHistoryPage'),
                    'AttemptHistoryPage',
                  ),
                },
                {
                  path: 'progress',
                  ...lazyPage(
                    () => import('@/features/progress/pages/ProgressPage'),
                    'ProgressPage',
                  ),
                },
              ]),
              withPermission(PERMISSION.AI_ANALYSIS_VIEW, [
                {
                  path: 'ai-analysis',
                  ...lazyPage(
                    () => import('@/features/ai-analysis/pages/AiAnalysisPage'),
                    'AiAnalysisPage',
                  ),
                },
              ]),
              // Bộ luyện tập AI (SPRINT-61): danh sách theo quyền Xem, trang tạo bộ theo quyền Thêm
              withPermission(PERMISSION.AI_PRACTICE_VIEW, [
                {
                  path: 'ai-practice',
                  ...lazyPage(
                    () => import('@/features/ai-practice/pages/PracticeSetsPage'),
                    'PracticeSetsPage',
                  ),
                },
              ]),
              withPermission(PERMISSION.AI_PRACTICE_CREATE, [
                {
                  path: 'ai-practice/new',
                  ...lazyPage(
                    () => import('@/features/ai-practice/pages/CreatePracticeSetPage'),
                    'CreatePracticeSetPage',
                  ),
                },
              ]),
              {
                path: 'profile',
                ...lazyPage(() => import('@/features/profile/ProfilePage'), 'ProfilePage'),
              },
              {
                path: 'profile/password',
                ...lazyPage(
                  () => import('@/features/profile/ChangePasswordPage'),
                  'ChangePasswordPage',
                ),
              },
              withPermission(PERMISSION.AI_CHAT_VIEW, [
                {
                  // Có hoặc không có mã hội thoại đều là một trang, chuyển qua lại không dựng lại
                  path: 'assistant/:id?',
                  ...lazyPage(
                    () => import('@/features/ai-chat/pages/AssistantPage'),
                    'AssistantPage',
                  ),
                },
              ]),
            ],
          },
        ],
      },
      // Trang trạng thái hồ sơ: nơi duy nhất giáo viên chưa được duyệt vào được (RequireAuth đưa về
      // đây). Nằm ngoài khu giáo viên vì chưa có quyền nào trong khu đó; giao diện như trang auth
      {
        element: <AuthLayout />,
        children: [
          {
            path: TEACHER_APPLICATION_PATH,
            ...lazyPage(
              () => import('@/features/teacher-application/pages/TeacherApplicationPage'),
              'TeacherApplicationPage',
            ),
          },
        ],
      },
      // Khu vực giáo viên
      {
        element: <RequireRole roles={['TEACHER']} />,
        children: [
          {
            path: '/teacher',
            element: <TeacherLayout />,
            children: [
              {
                index: true,
                ...lazyPage(
                  () => import('@/features/teacher-dashboard/pages/TeacherOverviewPage'),
                  'TeacherOverviewPage',
                ),
              },
              withPermission(PERMISSION.QUESTION_VIEW, [
                {
                  path: 'questions',
                  ...lazyPage(
                    () => import('@/features/question-bank/pages/QuestionBankPage'),
                    'QuestionBankPage',
                  ),
                },
                {
                  path: 'questions/:id',
                  ...lazyPage(
                    () => import('@/features/question-bank/pages/QuestionFormPage'),
                    'QuestionFormPage',
                  ),
                },
                {
                  path: 'question-groups',
                  ...lazyPage(
                    () => import('@/features/question-bank/pages/QuestionGroupsPage'),
                    'QuestionGroupsPage',
                  ),
                },
                {
                  path: 'question-groups/:id',
                  ...lazyPage(
                    () => import('@/features/question-bank/pages/QuestionGroupDetailPage'),
                    'QuestionGroupDetailPage',
                  ),
                },
              ]),
              withPermission(PERMISSION.QUESTION_CREATE, [
                {
                  path: 'questions/new',
                  ...lazyPage(
                    () => import('@/features/question-bank/pages/QuestionFormPage'),
                    'QuestionFormPage',
                  ),
                },
                {
                  path: 'question-groups/new',
                  ...lazyPage(
                    () => import('@/features/question-bank/pages/QuestionGroupFormPage'),
                    'QuestionGroupFormPage',
                  ),
                },
                {
                  path: 'import',
                  ...lazyPage(
                    () => import('@/features/question-import/pages/QuestionImportPage'),
                    'QuestionImportPage',
                  ),
                },
              ]),
              withPermission(PERMISSION.QUESTION_UPDATE, [
                {
                  path: 'question-groups/:id/edit',
                  ...lazyPage(
                    () => import('@/features/question-bank/pages/QuestionGroupFormPage'),
                    'QuestionGroupFormPage',
                  ),
                },
              ]),
              withPermission(PERMISSION.EXAM_VIEW, [
                {
                  path: 'exams',
                  ...lazyPage(() => import('@/features/exams/pages/ExamsPage'), 'ExamsPage'),
                },
                {
                  path: 'exams/:id',
                  ...lazyPage(
                    () => import('@/features/exams/pages/ExamBuilderPage'),
                    'ExamBuilderPage',
                  ),
                },
                {
                  path: 'exams/:id/preview',
                  ...lazyPage(
                    () => import('@/features/exams/pages/ExamPreviewPage'),
                    'ExamPreviewPage',
                  ),
                },
              ]),
              withPermission(PERMISSION.GRADING_VIEW, [
                {
                  path: 'assessments',
                  ...lazyPage(
                    () => import('@/features/grading/pages/GradingQueuePage'),
                    'GradingQueuePage',
                  ),
                },
                {
                  path: 'assessments/agreement',
                  ...lazyPage(
                    () => import('@/features/grading/pages/AgreementPage'),
                    'AgreementPage',
                  ),
                },
                {
                  path: 'assessments/:answerId',
                  ...lazyPage(
                    () => import('@/features/grading/pages/GradingDetailPage'),
                    'GradingDetailPage',
                  ),
                },
              ]),
              {
                path: 'profile',
                ...lazyPage(() => import('@/features/profile/ProfilePage'), 'ProfilePage'),
              },
              {
                path: 'profile/password',
                ...lazyPage(
                  () => import('@/features/profile/ChangePasswordPage'),
                  'ChangePasswordPage',
                ),
              },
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
              {
                index: true,
                ...lazyPage(
                  () => import('@/features/admin/pages/AdminOverviewPage'),
                  'AdminOverviewPage',
                ),
              },
              {
                path: 'users',
                ...lazyPage(
                  () => import('@/features/admin-users/pages/AdminUsersPage'),
                  'AdminUsersPage',
                ),
              },
              {
                path: 'users/:id',
                ...lazyPage(
                  () => import('@/features/admin-users/pages/AdminUserDetailPage'),
                  'AdminUserDetailPage',
                ),
              },
              {
                path: 'teacher-applications',
                ...lazyPage(
                  () =>
                    import('@/features/admin-teacher-applications/pages/AdminTeacherApplicationsPage'),
                  'AdminTeacherApplicationsPage',
                ),
              },
              {
                path: 'teacher-applications/:id',
                ...lazyPage(
                  () =>
                    import('@/features/admin-teacher-applications/pages/AdminTeacherApplicationDetailPage'),
                  'AdminTeacherApplicationDetailPage',
                ),
              },
              {
                path: 'audit-logs',
                ...lazyPage(
                  () => import('@/features/admin-audit-logs/pages/AdminAuditLogsPage'),
                  'AdminAuditLogsPage',
                ),
              },
              {
                path: 'settings',
                ...lazyPage(
                  () => import('@/features/admin-settings/pages/AdminSettingsPage'),
                  'AdminSettingsPage',
                ),
              },
              {
                path: 'ai-usage',
                ...lazyPage(
                  () => import('@/features/admin-ai/pages/AdminAiUsagePage'),
                  'AdminAiUsagePage',
                ),
              },
              {
                path: 'reports',
                ...lazyPage(
                  () => import('@/features/admin-reports/pages/AdminReportsPage'),
                  'AdminReportsPage',
                ),
              },
              {
                path: 'subjects',
                ...lazyPage(
                  () => import('@/features/admin-subjects/pages/AdminSubjectsPage'),
                  'AdminSubjectsPage',
                ),
              },
              {
                path: 'subjects/:id',
                ...lazyPage(
                  () => import('@/features/admin-subjects/pages/AdminSubjectDetailPage'),
                  'AdminSubjectDetailPage',
                ),
              },
              {
                path: 'knowledge',
                ...lazyPage(
                  () => import('@/features/admin-knowledge/pages/AdminKnowledgePage'),
                  'AdminKnowledgePage',
                ),
              },
              {
                path: 'knowledge/new',
                ...lazyPage(
                  () => import('@/features/admin-knowledge/pages/AdminKnowledgeNotePage'),
                  'AdminKnowledgeNotePage',
                ),
              },
              {
                path: 'knowledge/:id',
                ...lazyPage(
                  () => import('@/features/admin-knowledge/pages/AdminKnowledgeNotePage'),
                  'AdminKnowledgeNotePage',
                ),
              },
              {
                path: 'roles',
                ...lazyPage(
                  () => import('@/features/admin-roles/pages/AdminRolesPage'),
                  'AdminRolesPage',
                ),
              },
              {
                path: 'profile',
                ...lazyPage(() => import('@/features/profile/ProfilePage'), 'ProfilePage'),
              },
              {
                path: 'profile/password',
                ...lazyPage(
                  () => import('@/features/profile/ChangePasswordPage'),
                  'ChangePasswordPage',
                ),
              },
              ...ADMIN_PLACEHOLDERS.map((path) => ({
                path,
                element: (
                  <ComingSoonPage
                    title={t(adminNavItem(path)?.label ?? t('Quản trị'))}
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

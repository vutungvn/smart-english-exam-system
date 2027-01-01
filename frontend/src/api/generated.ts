import { baseApi as api } from './base-api';
export const addTagTypes = [
  'Auth',
  'Teacher Applications',
  'Admin Teacher Applications',
  'Notifications',
  'Me',
  'Subjects',
  'Admin Subjects',
  'Questions',
  'Question Groups',
  'Question Import',
  'Exams',
  'Exam Catalog',
  'Attempts',
  'Teacher Assessments',
  'Progress',
  'AI Explanations',
  'AI Analyses',
  'AI Practice',
  'Admin Knowledge',
  'AI Chat',
  'Admin Users',
  'Admin Audit Logs',
  'Admin Dashboard',
  'Admin AI',
  'Admin Reports',
  'Admin Settings',
  'Settings',
  'Admin Roles',
  'Teacher Dashboard',
] as const;
const injectedRtkApi = api
  .enhanceEndpoints({
    addTagTypes,
  })
  .injectEndpoints({
    endpoints: (build) => ({
      register: build.mutation<RegisterApiResponse, RegisterApiArg>({
        query: (queryArg) => ({ url: `/api/v1/auth/register`, method: 'POST', body: queryArg }),
        invalidatesTags: ['Auth'],
      }),
      registerTeacher: build.mutation<RegisterTeacherApiResponse, RegisterTeacherApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/auth/register/teacher`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Auth'],
      }),
      verifyEmail: build.mutation<VerifyEmailApiResponse, VerifyEmailApiArg>({
        query: (queryArg) => ({ url: `/api/v1/auth/verify-email`, method: 'POST', body: queryArg }),
        invalidatesTags: ['Auth'],
      }),
      resendVerification: build.mutation<ResendVerificationApiResponse, ResendVerificationApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/auth/resend-verification`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Auth'],
      }),
      forgotPassword: build.mutation<ForgotPasswordApiResponse, ForgotPasswordApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/auth/forgot-password`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Auth'],
      }),
      validateResetToken: build.query<ValidateResetTokenApiResponse, ValidateResetTokenApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/auth/reset-password/validate`,
          params: {
            token: queryArg,
          },
        }),
        providesTags: ['Auth'],
      }),
      resetPassword: build.mutation<ResetPasswordApiResponse, ResetPasswordApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/auth/reset-password`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Auth'],
      }),
      login: build.mutation<LoginApiResponse, LoginApiArg>({
        query: (queryArg) => ({ url: `/api/v1/auth/login`, method: 'POST', body: queryArg }),
        invalidatesTags: ['Auth'],
      }),
      refresh: build.mutation<RefreshApiResponse, RefreshApiArg>({
        query: () => ({ url: `/api/v1/auth/refresh`, method: 'POST' }),
        invalidatesTags: ['Auth'],
      }),
      logout: build.mutation<LogoutApiResponse, LogoutApiArg>({
        query: () => ({ url: `/api/v1/auth/logout`, method: 'POST' }),
        invalidatesTags: ['Auth'],
      }),
      listMyApplications: build.query<ListMyApplicationsApiResponse, ListMyApplicationsApiArg>({
        query: () => ({ url: `/api/v1/teacher/applications` }),
        providesTags: ['Teacher Applications'],
      }),
      resubmitApplication: build.mutation<
        ResubmitApplicationApiResponse,
        ResubmitApplicationApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/applications`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Teacher Applications'],
      }),
      listTeacherApplications: build.query<
        ListTeacherApplicationsApiResponse,
        ListTeacherApplicationsApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/teacher-applications`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            queue: queryArg.queue,
            q: queryArg.q,
          },
        }),
        providesTags: ['Admin Teacher Applications'],
      }),
      getTeacherApplication: build.query<
        GetTeacherApplicationApiResponse,
        GetTeacherApplicationApiArg
      >({
        query: (queryArg) => ({ url: `/api/v1/admin/teacher-applications/${queryArg}` }),
        providesTags: ['Admin Teacher Applications'],
      }),
      approveTeacherApplication: build.mutation<
        ApproveTeacherApplicationApiResponse,
        ApproveTeacherApplicationApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/teacher-applications/${queryArg}/approve`,
          method: 'POST',
        }),
        invalidatesTags: ['Admin Teacher Applications'],
      }),
      rejectTeacherApplication: build.mutation<
        RejectTeacherApplicationApiResponse,
        RejectTeacherApplicationApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/teacher-applications/${queryArg.id}/reject`,
          method: 'POST',
          body: queryArg.rejectApplicationDto,
        }),
        invalidatesTags: ['Admin Teacher Applications'],
      }),
      listNotifications: build.query<ListNotificationsApiResponse, ListNotificationsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/me/notifications`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
          },
        }),
        providesTags: ['Notifications'],
      }),
      getUnreadNotificationCount: build.query<
        GetUnreadNotificationCountApiResponse,
        GetUnreadNotificationCountApiArg
      >({
        query: () => ({ url: `/api/v1/me/notifications/unread-count` }),
        providesTags: ['Notifications'],
      }),
      markAllNotificationsRead: build.mutation<
        MarkAllNotificationsReadApiResponse,
        MarkAllNotificationsReadApiArg
      >({
        query: () => ({ url: `/api/v1/me/notifications/read-all`, method: 'POST' }),
        invalidatesTags: ['Notifications'],
      }),
      markNotificationRead: build.mutation<
        MarkNotificationReadApiResponse,
        MarkNotificationReadApiArg
      >({
        query: (queryArg) => ({ url: `/api/v1/me/notifications/${queryArg}/read`, method: 'POST' }),
        invalidatesTags: ['Notifications'],
      }),
      getProfile: build.query<GetProfileApiResponse, GetProfileApiArg>({
        query: () => ({ url: `/api/v1/me` }),
        providesTags: ['Me'],
      }),
      updateProfile: build.mutation<UpdateProfileApiResponse, UpdateProfileApiArg>({
        query: (queryArg) => ({ url: `/api/v1/me`, method: 'PATCH', body: queryArg }),
        invalidatesTags: ['Me'],
      }),
      getLoginHistory: build.query<GetLoginHistoryApiResponse, GetLoginHistoryApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/me/login-history`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
          },
        }),
        providesTags: ['Me'],
      }),
      giveVoiceConsent: build.mutation<GiveVoiceConsentApiResponse, GiveVoiceConsentApiArg>({
        query: () => ({ url: `/api/v1/me/voice-consent`, method: 'PUT' }),
        invalidatesTags: ['Me'],
      }),
      changePassword: build.mutation<ChangePasswordApiResponse, ChangePasswordApiArg>({
        query: (queryArg) => ({ url: `/api/v1/me/password`, method: 'PATCH', body: queryArg }),
        invalidatesTags: ['Me'],
      }),
      uploadAvatar: build.mutation<UploadAvatarApiResponse, UploadAvatarApiArg>({
        query: (queryArg) => ({ url: `/api/v1/me/avatar`, method: 'POST', body: queryArg }),
        invalidatesTags: ['Me'],
      }),
      removeAvatar: build.mutation<RemoveAvatarApiResponse, RemoveAvatarApiArg>({
        query: () => ({ url: `/api/v1/me/avatar`, method: 'DELETE' }),
        invalidatesTags: ['Me'],
      }),
      listSubjects: build.query<ListSubjectsApiResponse, ListSubjectsApiArg>({
        query: () => ({ url: `/api/v1/subjects` }),
        providesTags: ['Subjects'],
      }),
      listTopics: build.query<ListTopicsApiResponse, ListTopicsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/subjects/${queryArg.id}/topics`,
          params: {
            skill: queryArg.skill,
            part: queryArg.part,
          },
        }),
        providesTags: ['Subjects'],
      }),
      listAdminSubjects: build.query<ListAdminSubjectsApiResponse, ListAdminSubjectsApiArg>({
        query: () => ({ url: `/api/v1/admin/subjects` }),
        providesTags: ['Admin Subjects'],
      }),
      createSubject: build.mutation<CreateSubjectApiResponse, CreateSubjectApiArg>({
        query: (queryArg) => ({ url: `/api/v1/admin/subjects`, method: 'POST', body: queryArg }),
        invalidatesTags: ['Admin Subjects'],
      }),
      getAdminSubject: build.query<GetAdminSubjectApiResponse, GetAdminSubjectApiArg>({
        query: (queryArg) => ({ url: `/api/v1/admin/subjects/${queryArg}` }),
        providesTags: ['Admin Subjects'],
      }),
      updateSubject: build.mutation<UpdateSubjectApiResponse, UpdateSubjectApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/subjects/${queryArg.id}`,
          method: 'PATCH',
          body: queryArg.updateSubjectDto,
        }),
        invalidatesTags: ['Admin Subjects'],
      }),
      deleteSubject: build.mutation<DeleteSubjectApiResponse, DeleteSubjectApiArg>({
        query: (queryArg) => ({ url: `/api/v1/admin/subjects/${queryArg}`, method: 'DELETE' }),
        invalidatesTags: ['Admin Subjects'],
      }),
      listAdminTopics: build.query<ListAdminTopicsApiResponse, ListAdminTopicsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/subjects/${queryArg.id}/topics`,
          params: {
            skill: queryArg.skill,
            part: queryArg.part,
          },
        }),
        providesTags: ['Admin Subjects'],
      }),
      createTopic: build.mutation<CreateTopicApiResponse, CreateTopicApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/subjects/${queryArg.id}/topics`,
          method: 'POST',
          body: queryArg.createTopicDto,
        }),
        invalidatesTags: ['Admin Subjects'],
      }),
      updateTopic: build.mutation<UpdateTopicApiResponse, UpdateTopicApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/subjects/${queryArg.id}/topics/${queryArg.topicId}`,
          method: 'PATCH',
          body: queryArg.updateTopicDto,
        }),
        invalidatesTags: ['Admin Subjects'],
      }),
      deleteTopic: build.mutation<DeleteTopicApiResponse, DeleteTopicApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/subjects/${queryArg.id}/topics/${queryArg.topicId}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['Admin Subjects'],
      }),
      listQuestions: build.query<ListQuestionsApiResponse, ListQuestionsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/questions`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            skill: queryArg.skill,
            part: queryArg.part,
            topicId: queryArg.topicId,
            type: queryArg['type'],
            difficulty: queryArg.difficulty,
            status: queryArg.status,
            groupId: queryArg.groupId,
            q: queryArg.q,
            mine: queryArg.mine,
            sort: queryArg.sort,
          },
        }),
        providesTags: ['Questions'],
      }),
      createQuestion: build.mutation<CreateQuestionApiResponse, CreateQuestionApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/questions`, method: 'POST', body: queryArg }),
        invalidatesTags: ['Questions'],
      }),
      getQuestion: build.query<GetQuestionApiResponse, GetQuestionApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/questions/${queryArg}` }),
        providesTags: ['Questions'],
      }),
      updateQuestion: build.mutation<UpdateQuestionApiResponse, UpdateQuestionApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/questions/${queryArg.id}`,
          method: 'PATCH',
          body: queryArg.updateQuestionDto,
        }),
        invalidatesTags: ['Questions'],
      }),
      deleteQuestion: build.mutation<DeleteQuestionApiResponse, DeleteQuestionApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/questions/${queryArg}`, method: 'DELETE' }),
        invalidatesTags: ['Questions'],
      }),
      bulkDeleteQuestions: build.mutation<
        BulkDeleteQuestionsApiResponse,
        BulkDeleteQuestionsApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/questions/bulk-delete`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Questions'],
      }),
      listQuestionGroups: build.query<ListQuestionGroupsApiResponse, ListQuestionGroupsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/question-groups`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            skill: queryArg.skill,
            part: queryArg.part,
            topicId: queryArg.topicId,
            status: queryArg.status,
            mine: queryArg.mine,
          },
        }),
        providesTags: ['Question Groups'],
      }),
      createQuestionGroup: build.mutation<
        CreateQuestionGroupApiResponse,
        CreateQuestionGroupApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/question-groups`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Question Groups'],
      }),
      getQuestionGroup: build.query<GetQuestionGroupApiResponse, GetQuestionGroupApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/question-groups/${queryArg}` }),
        providesTags: ['Question Groups'],
      }),
      updateQuestionGroup: build.mutation<
        UpdateQuestionGroupApiResponse,
        UpdateQuestionGroupApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/question-groups/${queryArg.id}`,
          method: 'PATCH',
          body: queryArg.updateQuestionGroupDto,
        }),
        invalidatesTags: ['Question Groups'],
      }),
      deleteQuestionGroup: build.mutation<
        DeleteQuestionGroupApiResponse,
        DeleteQuestionGroupApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/question-groups/${queryArg.id}`,
          method: 'DELETE',
          params: {
            withQuestions: queryArg.withQuestions,
          },
        }),
        invalidatesTags: ['Question Groups'],
      }),
      bulkDeleteQuestionGroups: build.mutation<
        BulkDeleteQuestionGroupsApiResponse,
        BulkDeleteQuestionGroupsApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/question-groups/bulk-delete`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Question Groups'],
      }),
      uploadQuestionMedia: build.mutation<
        UploadQuestionMediaApiResponse,
        UploadQuestionMediaApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/questions/${queryArg.id}/media/${queryArg.kind}`,
          method: 'PUT',
          body: queryArg.body,
        }),
        invalidatesTags: ['Questions'],
      }),
      removeQuestionMedia: build.mutation<
        RemoveQuestionMediaApiResponse,
        RemoveQuestionMediaApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/questions/${queryArg.id}/media/${queryArg.kind}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['Questions'],
      }),
      uploadQuestionGroupMedia: build.mutation<
        UploadQuestionGroupMediaApiResponse,
        UploadQuestionGroupMediaApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/question-groups/${queryArg.id}/media/${queryArg.kind}`,
          method: 'PUT',
          body: queryArg.body,
        }),
        invalidatesTags: ['Question Groups'],
      }),
      removeQuestionGroupMedia: build.mutation<
        RemoveQuestionGroupMediaApiResponse,
        RemoveQuestionGroupMediaApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/question-groups/${queryArg.id}/media/${queryArg.kind}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['Question Groups'],
      }),
      getQuestionImportTemplate: build.query<
        GetQuestionImportTemplateApiResponse,
        GetQuestionImportTemplateApiArg
      >({
        query: () => ({ url: `/api/v1/teacher/questions/import/template` }),
        providesTags: ['Question Import'],
      }),
      previewQuestionImport: build.mutation<
        PreviewQuestionImportApiResponse,
        PreviewQuestionImportApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/questions/import/preview`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Question Import'],
      }),
      confirmQuestionImport: build.mutation<
        ConfirmQuestionImportApiResponse,
        ConfirmQuestionImportApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/questions/import/${queryArg.token}/confirm`,
          method: 'POST',
          body: queryArg.confirmImportDto,
        }),
        invalidatesTags: ['Question Import'],
      }),
      getQuestionImportErrors: build.query<
        GetQuestionImportErrorsApiResponse,
        GetQuestionImportErrorsApiArg
      >({
        query: (queryArg) => ({ url: `/api/v1/teacher/questions/import/${queryArg}/errors` }),
        providesTags: ['Question Import'],
      }),
      listExams: build.query<ListExamsApiResponse, ListExamsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            status: queryArg.status,
            scoringScale: queryArg.scoringScale,
            q: queryArg.q,
          },
        }),
        providesTags: ['Exams'],
      }),
      createExam: build.mutation<CreateExamApiResponse, CreateExamApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/exams`, method: 'POST', body: queryArg }),
        invalidatesTags: ['Exams'],
      }),
      getExam: build.query<GetExamApiResponse, GetExamApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/exams/${queryArg}` }),
        providesTags: ['Exams'],
      }),
      updateExam: build.mutation<UpdateExamApiResponse, UpdateExamApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/${queryArg.id}`,
          method: 'PATCH',
          body: queryArg.updateExamDto,
        }),
        invalidatesTags: ['Exams'],
      }),
      deleteExam: build.mutation<DeleteExamApiResponse, DeleteExamApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/exams/${queryArg}`, method: 'DELETE' }),
        invalidatesTags: ['Exams'],
      }),
      bulkDeleteExams: build.mutation<BulkDeleteExamsApiResponse, BulkDeleteExamsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/bulk-delete`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Exams'],
      }),
      addSection: build.mutation<AddSectionApiResponse, AddSectionApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/${queryArg.id}/sections`,
          method: 'POST',
          body: queryArg.addExamSectionDto,
        }),
        invalidatesTags: ['Exams'],
      }),
      removeSection: build.mutation<RemoveSectionApiResponse, RemoveSectionApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/${queryArg.id}/sections/${queryArg.sectionId}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['Exams'],
      }),
      addQuestions: build.mutation<AddQuestionsApiResponse, AddQuestionsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/${queryArg.id}/sections/${queryArg.sectionId}/questions`,
          method: 'POST',
          body: queryArg.addExamQuestionsDto,
        }),
        invalidatesTags: ['Exams'],
      }),
      removeQuestion: build.mutation<RemoveQuestionApiResponse, RemoveQuestionApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/${queryArg.id}/sections/${queryArg.sectionId}/questions/${queryArg.examQuestionId}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['Exams'],
      }),
      getAutoFillCoverage: build.query<GetAutoFillCoverageApiResponse, GetAutoFillCoverageApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/exams/${queryArg}/auto-fill/coverage` }),
        providesTags: ['Exams'],
      }),
      previewAutoFill: build.mutation<PreviewAutoFillApiResponse, PreviewAutoFillApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/${queryArg.id}/auto-fill/preview`,
          method: 'POST',
          body: queryArg.autoFillPreviewDto,
        }),
        invalidatesTags: ['Exams'],
      }),
      applyAutoFill: build.mutation<ApplyAutoFillApiResponse, ApplyAutoFillApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/${queryArg.id}/auto-fill`,
          method: 'POST',
          body: queryArg.autoFillApplyDto,
        }),
        invalidatesTags: ['Exams'],
      }),
      validateExam: build.query<ValidateExamApiResponse, ValidateExamApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/exams/${queryArg}/validation` }),
        providesTags: ['Exams'],
      }),
      previewExam: build.query<PreviewExamApiResponse, PreviewExamApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/exams/${queryArg}/preview` }),
        providesTags: ['Exams'],
      }),
      publishExam: build.mutation<PublishExamApiResponse, PublishExamApiArg>({
        query: (queryArg) => ({ url: `/api/v1/teacher/exams/${queryArg}/publish`, method: 'POST' }),
        invalidatesTags: ['Exams'],
      }),
      unpublishExam: build.mutation<UnpublishExamApiResponse, UnpublishExamApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/exams/${queryArg}/unpublish`,
          method: 'POST',
        }),
        invalidatesTags: ['Exams'],
      }),
      listPublishedExams: build.query<ListPublishedExamsApiResponse, ListPublishedExamsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/exams`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            scoringScale: queryArg.scoringScale,
            skill: queryArg.skill,
            q: queryArg.q,
          },
        }),
        providesTags: ['Exam Catalog'],
      }),
      getPublishedExam: build.query<GetPublishedExamApiResponse, GetPublishedExamApiArg>({
        query: (queryArg) => ({ url: `/api/v1/exams/${queryArg}` }),
        providesTags: ['Exam Catalog'],
      }),
      startAttempt: build.mutation<StartAttemptApiResponse, StartAttemptApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/exams/${queryArg.id}/attempts`,
          method: 'POST',
          body: queryArg.startAttemptDto,
        }),
        invalidatesTags: ['Attempts'],
      }),
      listInProgressAttempts: build.query<
        ListInProgressAttemptsApiResponse,
        ListInProgressAttemptsApiArg
      >({
        query: () => ({ url: `/api/v1/me/attempts/in-progress` }),
        providesTags: ['Attempts'],
      }),
      listAttemptHistory: build.query<ListAttemptHistoryApiResponse, ListAttemptHistoryApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/me/attempts`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            examId: queryArg.examId,
            mode: queryArg.mode,
            sort: queryArg.sort,
          },
        }),
        providesTags: ['Attempts'],
      }),
      getAttemptReview: build.query<GetAttemptReviewApiResponse, GetAttemptReviewApiArg>({
        query: (queryArg) => ({ url: `/api/v1/attempts/${queryArg}/review` }),
        providesTags: ['Attempts'],
      }),
      getAttempt: build.query<GetAttemptApiResponse, GetAttemptApiArg>({
        query: (queryArg) => ({ url: `/api/v1/attempts/${queryArg}` }),
        providesTags: ['Attempts'],
      }),
      saveAnswer: build.mutation<SaveAnswerApiResponse, SaveAnswerApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/attempts/${queryArg.id}/answers/${queryArg.examQuestionId}`,
          method: 'PUT',
          body: queryArg.saveAnswerDto,
        }),
        invalidatesTags: ['Attempts'],
      }),
      saveRecording: build.mutation<SaveRecordingApiResponse, SaveRecordingApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/attempts/${queryArg.id}/answers/${queryArg.examQuestionId}/audio`,
          method: 'PUT',
          body: queryArg.body,
        }),
        invalidatesTags: ['Attempts'],
      }),
      saveAudioPlay: build.mutation<SaveAudioPlayApiResponse, SaveAudioPlayApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/attempts/${queryArg.id}/audio-plays/${queryArg.audioId}`,
          method: 'PUT',
          body: queryArg.saveAudioPlayDto,
        }),
        invalidatesTags: ['Attempts'],
      }),
      syncAnswers: build.mutation<SyncAnswersApiResponse, SyncAnswersApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/attempts/${queryArg.id}/answers`,
          method: 'PATCH',
          body: queryArg.syncAnswersDto,
        }),
        invalidatesTags: ['Attempts'],
      }),
      submitAttempt: build.mutation<SubmitAttemptApiResponse, SubmitAttemptApiArg>({
        query: (queryArg) => ({ url: `/api/v1/attempts/${queryArg}/submit`, method: 'POST' }),
        invalidatesTags: ['Attempts'],
      }),
      cancelAttempt: build.mutation<CancelAttemptApiResponse, CancelAttemptApiArg>({
        query: (queryArg) => ({ url: `/api/v1/attempts/${queryArg}/cancel`, method: 'POST' }),
        invalidatesTags: ['Attempts'],
      }),
      regradeAssessment: build.mutation<RegradeAssessmentApiResponse, RegradeAssessmentApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/attempts/${queryArg.id}/assessments/${queryArg.assessmentId}/regrade`,
          method: 'POST',
        }),
        invalidatesTags: ['Attempts'],
      }),
      requestAssessmentReview: build.mutation<
        RequestAssessmentReviewApiResponse,
        RequestAssessmentReviewApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/attempts/${queryArg.id}/assessments/${queryArg.assessmentId}/review-request`,
          method: 'POST',
          body: queryArg.requestReviewDto,
        }),
        invalidatesTags: ['Attempts'],
      }),
      listTeacherAssessments: build.query<
        ListTeacherAssessmentsApiResponse,
        ListTeacherAssessmentsApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/assessments`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            tab: queryArg.tab,
            scope: queryArg.scope,
            skill: queryArg.skill,
          },
        }),
        providesTags: ['Teacher Assessments'],
      }),
      getNextCalibration: build.query<GetNextCalibrationApiResponse, GetNextCalibrationApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/assessments/calibration/next`,
          params: {
            scope: queryArg.scope,
            skill: queryArg.skill,
          },
        }),
        providesTags: ['Teacher Assessments'],
      }),
      getAssessmentAgreement: build.query<
        GetAssessmentAgreementApiResponse,
        GetAssessmentAgreementApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/assessments/agreement`,
          params: {
            scope: queryArg.scope,
            sample: queryArg.sample,
          },
        }),
        providesTags: ['Teacher Assessments'],
      }),
      getTeacherAssessment: build.query<
        GetTeacherAssessmentApiResponse,
        GetTeacherAssessmentApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/assessments/${queryArg.answerId}`,
          params: {
            blind: queryArg.blind,
          },
        }),
        providesTags: ['Teacher Assessments'],
      }),
      gradeTeacherAssessment: build.mutation<
        GradeTeacherAssessmentApiResponse,
        GradeTeacherAssessmentApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/teacher/assessments/${queryArg.answerId}`,
          method: 'PUT',
          body: queryArg.gradeAnswerDto,
        }),
        invalidatesTags: ['Teacher Assessments'],
      }),
      getScoreTrend: build.query<GetScoreTrendApiResponse, GetScoreTrendApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/me/progress/score-trend`,
          params: {
            range: queryArg,
          },
        }),
        providesTags: ['Progress'],
      }),
      getProgressSkills: build.query<GetProgressSkillsApiResponse, GetProgressSkillsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/me/progress/skills`,
          params: {
            range: queryArg,
          },
        }),
        providesTags: ['Progress'],
      }),
      getAbilityStats: build.query<GetAbilityStatsApiResponse, GetAbilityStatsApiArg>({
        query: () => ({ url: `/api/v1/me/progress/ability-stats` }),
        providesTags: ['Progress'],
      }),
      getAiExplanation: build.query<GetAiExplanationApiResponse, GetAiExplanationApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/attempts/${queryArg.id}/questions/${queryArg.examQuestionId}/ai-explanation`,
        }),
        providesTags: ['AI Explanations'],
      }),
      getMyAiQuotas: build.query<GetMyAiQuotasApiResponse, GetMyAiQuotasApiArg>({
        query: () => ({ url: `/api/v1/me/ai-quotas` }),
        providesTags: ['AI Explanations'],
      }),
      requestAnalysis: build.mutation<RequestAnalysisApiResponse, RequestAnalysisApiArg>({
        query: () => ({ url: `/api/v1/ai/analyses`, method: 'POST' }),
        invalidatesTags: ['AI Analyses'],
      }),
      getLatestAnalysis: build.query<GetLatestAnalysisApiResponse, GetLatestAnalysisApiArg>({
        query: () => ({ url: `/api/v1/ai/analyses/latest` }),
        providesTags: ['AI Analyses'],
      }),
      getAnalysis: build.query<GetAnalysisApiResponse, GetAnalysisApiArg>({
        query: (queryArg) => ({ url: `/api/v1/ai/analyses/${queryArg}` }),
        providesTags: ['AI Analyses'],
      }),
      getRecommendations: build.query<GetRecommendationsApiResponse, GetRecommendationsApiArg>({
        query: () => ({ url: `/api/v1/ai/recommendations` }),
        providesTags: ['AI Practice'],
      }),
      createPracticeSet: build.mutation<CreatePracticeSetApiResponse, CreatePracticeSetApiArg>({
        query: (queryArg) => ({ url: `/api/v1/ai/practice-sets`, method: 'POST', body: queryArg }),
        invalidatesTags: ['AI Practice'],
      }),
      listPracticeSets: build.query<ListPracticeSetsApiResponse, ListPracticeSetsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/ai/practice-sets`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
          },
        }),
        providesTags: ['AI Practice'],
      }),
      discardPracticeSet: build.mutation<DiscardPracticeSetApiResponse, DiscardPracticeSetApiArg>({
        query: (queryArg) => ({ url: `/api/v1/ai/practice-sets/${queryArg}`, method: 'DELETE' }),
        invalidatesTags: ['AI Practice'],
      }),
      getKnowledgeStats: build.query<GetKnowledgeStatsApiResponse, GetKnowledgeStatsApiArg>({
        query: () => ({ url: `/api/v1/admin/knowledge/stats` }),
        providesTags: ['Admin Knowledge'],
      }),
      searchKnowledge: build.mutation<SearchKnowledgeApiResponse, SearchKnowledgeApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/knowledge/search`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Knowledge'],
      }),
      listKnowledgeNotes: build.query<ListKnowledgeNotesApiResponse, ListKnowledgeNotesApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/knowledge/notes`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            q: queryArg.q,
            category: queryArg.category,
            skill: queryArg.skill,
            status: queryArg.status,
          },
        }),
        providesTags: ['Admin Knowledge'],
      }),
      createKnowledgeNote: build.mutation<
        CreateKnowledgeNoteApiResponse,
        CreateKnowledgeNoteApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/knowledge/notes`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Knowledge'],
      }),
      getKnowledgeNote: build.query<GetKnowledgeNoteApiResponse, GetKnowledgeNoteApiArg>({
        query: (queryArg) => ({ url: `/api/v1/admin/knowledge/notes/${queryArg}` }),
        providesTags: ['Admin Knowledge'],
      }),
      updateKnowledgeNote: build.mutation<
        UpdateKnowledgeNoteApiResponse,
        UpdateKnowledgeNoteApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/knowledge/notes/${queryArg.id}`,
          method: 'PATCH',
          body: queryArg.updateKnowledgeNoteDto,
        }),
        invalidatesTags: ['Admin Knowledge'],
      }),
      deleteKnowledgeNote: build.mutation<
        DeleteKnowledgeNoteApiResponse,
        DeleteKnowledgeNoteApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/knowledge/notes/${queryArg}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['Admin Knowledge'],
      }),
      retryKnowledgeNote: build.mutation<RetryKnowledgeNoteApiResponse, RetryKnowledgeNoteApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/knowledge/notes/${queryArg}/retry`,
          method: 'POST',
        }),
        invalidatesTags: ['Admin Knowledge'],
      }),
      getChatStatus: build.query<GetChatStatusApiResponse, GetChatStatusApiArg>({
        query: () => ({ url: `/api/v1/ai/chat/status` }),
        providesTags: ['AI Chat'],
      }),
      openChatConversation: build.mutation<
        OpenChatConversationApiResponse,
        OpenChatConversationApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/ai/chat/conversations`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['AI Chat'],
      }),
      listChatConversations: build.query<
        ListChatConversationsApiResponse,
        ListChatConversationsApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/ai/chat/conversations`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
          },
        }),
        providesTags: ['AI Chat'],
      }),
      getChatConversation: build.query<GetChatConversationApiResponse, GetChatConversationApiArg>({
        query: (queryArg) => ({ url: `/api/v1/ai/chat/conversations/${queryArg}` }),
        providesTags: ['AI Chat'],
      }),
      renameChatConversation: build.mutation<
        RenameChatConversationApiResponse,
        RenameChatConversationApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/ai/chat/conversations/${queryArg.id}`,
          method: 'PATCH',
          body: queryArg.renameChatConversationDto,
        }),
        invalidatesTags: ['AI Chat'],
      }),
      deleteChatConversation: build.mutation<
        DeleteChatConversationApiResponse,
        DeleteChatConversationApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/ai/chat/conversations/${queryArg}`,
          method: 'DELETE',
        }),
        invalidatesTags: ['AI Chat'],
      }),
      listChatMessages: build.query<ListChatMessagesApiResponse, ListChatMessagesApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/ai/chat/conversations/${queryArg.id}/messages`,
          params: {
            before: queryArg.before,
            limit: queryArg.limit,
          },
        }),
        providesTags: ['AI Chat'],
      }),
      sendChatMessage: build.mutation<SendChatMessageApiResponse, SendChatMessageApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/ai/chat/conversations/${queryArg.id}/messages`,
          method: 'POST',
          body: queryArg.sendChatMessageDto,
        }),
        invalidatesTags: ['AI Chat'],
      }),
      stopChatReply: build.mutation<StopChatReplyApiResponse, StopChatReplyApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/ai/chat/conversations/${queryArg.id}/messages/${queryArg.messageId}/stop`,
          method: 'POST',
        }),
        invalidatesTags: ['AI Chat'],
      }),
      retryChatReply: build.mutation<RetryChatReplyApiResponse, RetryChatReplyApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/ai/chat/conversations/${queryArg.id}/messages/${queryArg.messageId}/retry`,
          method: 'POST',
        }),
        invalidatesTags: ['AI Chat'],
      }),
      getChatNoteSource: build.query<GetChatNoteSourceApiResponse, GetChatNoteSourceApiArg>({
        query: (queryArg) => ({ url: `/api/v1/ai/chat/sources/notes/${queryArg}` }),
        providesTags: ['AI Chat'],
      }),
      listAdminUsers: build.query<ListAdminUsersApiResponse, ListAdminUsersApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/users`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            q: queryArg.q,
            role: queryArg.role,
            status: queryArg.status,
            sort: queryArg.sort,
          },
        }),
        providesTags: ['Admin Users'],
      }),
      exportAdminUsers: build.mutation<ExportAdminUsersApiResponse, ExportAdminUsersApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/users/export`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Users'],
      }),
      getAdminUser: build.query<GetAdminUserApiResponse, GetAdminUserApiArg>({
        query: (queryArg) => ({ url: `/api/v1/admin/users/${queryArg}` }),
        providesTags: ['Admin Users'],
      }),
      updateAdminUser: build.mutation<UpdateAdminUserApiResponse, UpdateAdminUserApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/users/${queryArg.id}`,
          method: 'PATCH',
          body: queryArg.adminUpdateUserDto,
        }),
        invalidatesTags: ['Admin Users'],
      }),
      lockAdminUser: build.mutation<LockAdminUserApiResponse, LockAdminUserApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/users/${queryArg.id}/lock`,
          method: 'POST',
          body: queryArg.lockUserDto,
        }),
        invalidatesTags: ['Admin Users'],
      }),
      unlockAdminUser: build.mutation<UnlockAdminUserApiResponse, UnlockAdminUserApiArg>({
        query: (queryArg) => ({ url: `/api/v1/admin/users/${queryArg}/unlock`, method: 'POST' }),
        invalidatesTags: ['Admin Users'],
      }),
      getAdminUserLoginHistory: build.query<
        GetAdminUserLoginHistoryApiResponse,
        GetAdminUserLoginHistoryApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/users/${queryArg.id}/login-history`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
          },
        }),
        providesTags: ['Admin Users'],
      }),
      listAuditLogs: build.query<ListAuditLogsApiResponse, ListAuditLogsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/audit-logs`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            from: queryArg['from'],
            to: queryArg.to,
            actorId: queryArg.actorId,
            q: queryArg.q,
            action: queryArg.action,
            entity: queryArg.entity,
            entityId: queryArg.entityId,
            sort: queryArg.sort,
          },
        }),
        providesTags: ['Admin Audit Logs'],
      }),
      getAuditLogFilters: build.query<GetAuditLogFiltersApiResponse, GetAuditLogFiltersApiArg>({
        query: () => ({ url: `/api/v1/admin/audit-logs/filters` }),
        providesTags: ['Admin Audit Logs'],
      }),
      exportAuditLogs: build.mutation<ExportAuditLogsApiResponse, ExportAuditLogsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/audit-logs/export`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Audit Logs'],
      }),
      getAuditLog: build.query<GetAuditLogApiResponse, GetAuditLogApiArg>({
        query: (queryArg) => ({ url: `/api/v1/admin/audit-logs/${queryArg}` }),
        providesTags: ['Admin Audit Logs'],
      }),
      getOverview: build.query<GetOverviewApiResponse, GetOverviewApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/dashboard/overview`,
          params: {
            from: queryArg['from'],
            to: queryArg.to,
          },
        }),
        providesTags: ['Admin Dashboard'],
      }),
      getTrends: build.query<GetTrendsApiResponse, GetTrendsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/dashboard/trends`,
          params: {
            from: queryArg['from'],
            to: queryArg.to,
            granularity: queryArg.granularity,
          },
        }),
        providesTags: ['Admin Dashboard'],
      }),
      refreshDashboard: build.mutation<RefreshDashboardApiResponse, RefreshDashboardApiArg>({
        query: () => ({ url: `/api/v1/admin/dashboard/refresh`, method: 'POST' }),
        invalidatesTags: ['Admin Dashboard'],
      }),
      getAiUsage: build.query<GetAiUsageApiResponse, GetAiUsageApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/ai/usage`,
          params: {
            from: queryArg['from'],
            to: queryArg.to,
            granularity: queryArg.granularity,
          },
        }),
        providesTags: ['Admin AI'],
      }),
      getAiToday: build.query<GetAiTodayApiResponse, GetAiTodayApiArg>({
        query: () => ({ url: `/api/v1/admin/ai/today` }),
        providesTags: ['Admin AI'],
      }),
      getStudentActivityReport: build.query<
        GetStudentActivityReportApiResponse,
        GetStudentActivityReportApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/student-activity`,
          params: {
            from: queryArg['from'],
            to: queryArg.to,
            granularity: queryArg.granularity,
          },
        }),
        providesTags: ['Admin Reports'],
      }),
      listStudentActivity: build.query<ListStudentActivityApiResponse, ListStudentActivityApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/student-activity/students`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            from: queryArg['from'],
            to: queryArg.to,
            granularity: queryArg.granularity,
            q: queryArg.q,
            activity: queryArg.activity,
            sort: queryArg.sort,
          },
        }),
        providesTags: ['Admin Reports'],
      }),
      exportStudentActivity: build.mutation<
        ExportStudentActivityApiResponse,
        ExportStudentActivityApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/student-activity/export`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Reports'],
      }),
      getContentUsageReport: build.query<
        GetContentUsageReportApiResponse,
        GetContentUsageReportApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/content-usage`,
          params: {
            from: queryArg['from'],
            to: queryArg.to,
          },
        }),
        providesTags: ['Admin Reports'],
      }),
      listExamUsage: build.query<ListExamUsageApiResponse, ListExamUsageApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/content-usage/exams`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            from: queryArg['from'],
            to: queryArg.to,
            granularity: queryArg.granularity,
            q: queryArg.q,
            scale: queryArg.scale,
            sort: queryArg.sort,
          },
        }),
        providesTags: ['Admin Reports'],
      }),
      listQuestionUsage: build.query<ListQuestionUsageApiResponse, ListQuestionUsageApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/content-usage/questions`,
          params: {
            page: queryArg.page,
            limit: queryArg.limit,
            from: queryArg['from'],
            to: queryArg.to,
            granularity: queryArg.granularity,
            skill: queryArg.skill,
            part: queryArg.part,
            sort: queryArg.sort,
          },
        }),
        providesTags: ['Admin Reports'],
      }),
      exportContentUsage: build.mutation<ExportContentUsageApiResponse, ExportContentUsageApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/content-usage/export`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Reports'],
      }),
      getAiContentReport: build.query<GetAiContentReportApiResponse, GetAiContentReportApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/ai-content`,
          params: {
            from: queryArg['from'],
            to: queryArg.to,
          },
        }),
        providesTags: ['Admin Reports'],
      }),
      exportAiContent: build.mutation<ExportAiContentApiResponse, ExportAiContentApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/reports/ai-content/export`,
          method: 'POST',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Reports'],
      }),
      getAdminSettings: build.query<GetAdminSettingsApiResponse, GetAdminSettingsApiArg>({
        query: () => ({ url: `/api/v1/admin/settings` }),
        providesTags: ['Admin Settings'],
      }),
      getRecordingImpact: build.query<GetRecordingImpactApiResponse, GetRecordingImpactApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/settings/recording/impact`,
          params: {
            retentionDays: queryArg,
          },
        }),
        providesTags: ['Admin Settings'],
      }),
      updateScoringSettings: build.mutation<
        UpdateScoringSettingsApiResponse,
        UpdateScoringSettingsApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/settings/scoring`,
          method: 'PATCH',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Settings'],
      }),
      updateAiSettings: build.mutation<UpdateAiSettingsApiResponse, UpdateAiSettingsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/settings/ai`,
          method: 'PATCH',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Settings'],
      }),
      updateRecordingSettings: build.mutation<
        UpdateRecordingSettingsApiResponse,
        UpdateRecordingSettingsApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/settings/recording`,
          method: 'PATCH',
          body: queryArg,
        }),
        invalidatesTags: ['Admin Settings'],
      }),
      resetSettings: build.mutation<ResetSettingsApiResponse, ResetSettingsApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/admin/settings/${queryArg.group}/reset`,
          method: 'POST',
          body: queryArg.resetSettingsDto,
        }),
        invalidatesTags: ['Admin Settings'],
      }),
      getPublicSettings: build.query<GetPublicSettingsApiResponse, GetPublicSettingsApiArg>({
        query: () => ({ url: `/api/v1/settings/public` }),
        providesTags: ['Settings'],
      }),
      listAdminRoles: build.query<ListAdminRolesApiResponse, ListAdminRolesApiArg>({
        query: () => ({ url: `/api/v1/admin/roles` }),
        providesTags: ['Admin Roles'],
      }),
      getRolePermissions: build.query<GetRolePermissionsApiResponse, GetRolePermissionsApiArg>({
        query: (queryArg) => ({ url: `/api/v1/admin/roles/${queryArg}/permissions` }),
        providesTags: ['Admin Roles'],
      }),
      updateRolePermissions: build.mutation<
        UpdateRolePermissionsApiResponse,
        UpdateRolePermissionsApiArg
      >({
        query: (queryArg) => ({
          url: `/api/v1/admin/roles/${queryArg.id}/permissions`,
          method: 'PUT',
          body: queryArg.updateRolePermissionsDto,
        }),
        invalidatesTags: ['Admin Roles'],
      }),
      getTeacherOverview: build.query<GetTeacherOverviewApiResponse, GetTeacherOverviewApiArg>({
        query: (queryArg) => ({
          url: `/api/v1/teacher/dashboard/overview`,
          params: {
            from: queryArg['from'],
            to: queryArg.to,
          },
        }),
        providesTags: ['Teacher Dashboard'],
      }),
      refreshTeacherDashboard: build.mutation<
        RefreshTeacherDashboardApiResponse,
        RefreshTeacherDashboardApiArg
      >({
        query: () => ({ url: `/api/v1/teacher/dashboard/refresh`, method: 'POST' }),
        invalidatesTags: ['Teacher Dashboard'],
      }),
    }),
    overrideExisting: false,
  });
export { injectedRtkApi as api };
export type RegisterApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: RegisterResult;
};
export type RegisterApiArg = RegisterDto;
export type RegisterTeacherApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: RegisterResult;
};
export type RegisterTeacherApiArg = RegisterTeacherDto & {
  /** Tệp minh chứng (không bắt buộc): tối đa 3 tệp PDF, JPG, PNG, mỗi tệp 5 MB */
  credentials?: Blob[];
};
export type VerifyEmailApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: VerifyEmailResult;
};
export type VerifyEmailApiArg = VerifyEmailDto;
export type ResendVerificationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type ResendVerificationApiArg = EmailDto;
export type ForgotPasswordApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type ForgotPasswordApiArg = EmailDto;
export type ValidateResetTokenApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type ValidateResetTokenApiArg =
  /** Token trong liên kết đặt lại mật khẩu (phần sau "token=") */ string;
export type ResetPasswordApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type ResetPasswordApiArg = ResetPasswordDto;
export type LoginApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AuthSession;
};
export type LoginApiArg = LoginDto;
export type RefreshApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AuthSession;
};
export type RefreshApiArg = void;
export type LogoutApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type LogoutApiArg = void;
export type ListMyApplicationsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: MyTeacherApplication[];
};
export type ListMyApplicationsApiArg = void;
export type ResubmitApplicationApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: MyTeacherApplication[];
};
export type ResubmitApplicationApiArg = ResubmitApplicationDto & {
  /** Tệp minh chứng mới (không bắt buộc): PDF, JPG, PNG, mỗi tệp 5 MB */
  credentials?: Blob[];
};
export type ListTeacherApplicationsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminTeacherApplicationListItem[];
  meta: PaginationMetaDto;
};
export type ListTeacherApplicationsApiArg = {
  page?: number;
  limit?: number;
  queue?: TeacherApplicationQueue;
  /** Tìm theo họ tên hoặc email giáo viên (không phân biệt hoa thường) */
  q?: string;
};
export type GetTeacherApplicationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminTeacherApplicationDetail;
};
export type GetTeacherApplicationApiArg = string;
export type ApproveTeacherApplicationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminTeacherApplicationDetail;
};
export type ApproveTeacherApplicationApiArg = string;
export type RejectTeacherApplicationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminTeacherApplicationDetail;
};
export type RejectTeacherApplicationApiArg = {
  id: string;
  rejectApplicationDto: RejectApplicationDto;
};
export type ListNotificationsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: NotificationItem[];
  meta: PaginationMetaDto;
};
export type ListNotificationsApiArg = {
  page?: number;
  limit?: number;
};
export type GetUnreadNotificationCountApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: UnreadNotificationCount;
};
export type GetUnreadNotificationCountApiArg = void;
export type MarkAllNotificationsReadApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type MarkAllNotificationsReadApiArg = void;
export type MarkNotificationReadApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type MarkNotificationReadApiArg = string;
export type GetProfileApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: MeProfile;
};
export type GetProfileApiArg = void;
export type UpdateProfileApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: MeProfile;
};
export type UpdateProfileApiArg = UpdateProfileDto;
export type GetLoginHistoryApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: LoginHistoryItem[];
  meta: PaginationMetaDto;
};
export type GetLoginHistoryApiArg = {
  page?: number;
  limit?: number;
};
export type GiveVoiceConsentApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: MeProfile;
};
export type GiveVoiceConsentApiArg = void;
export type ChangePasswordApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type ChangePasswordApiArg = ChangePasswordDto;
export type UploadAvatarApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: MeProfile;
};
export type UploadAvatarApiArg = {
  /** Ảnh JPEG, PNG hoặc WebP, tối đa 5 MB */
  file: Blob;
};
export type RemoveAvatarApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: MeProfile;
};
export type RemoveAvatarApiArg = void;
export type ListSubjectsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: SubjectItem[];
};
export type ListSubjectsApiArg = void;
export type ListTopicsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: TopicItem[];
};
export type ListTopicsApiArg = {
  id: string;
  skill?: Skill;
  part?: number;
};
export type ListAdminSubjectsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminSubjectItem[];
};
export type ListAdminSubjectsApiArg = void;
export type CreateSubjectApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: AdminSubjectItem;
};
export type CreateSubjectApiArg = CreateSubjectDto;
export type GetAdminSubjectApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminSubjectItem;
};
export type GetAdminSubjectApiArg = string;
export type UpdateSubjectApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminSubjectItem;
};
export type UpdateSubjectApiArg = {
  id: string;
  updateSubjectDto: UpdateSubjectDto;
};
export type DeleteSubjectApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type DeleteSubjectApiArg = string;
export type ListAdminTopicsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminTopicItem[];
};
export type ListAdminTopicsApiArg = {
  id: string;
  skill?: Skill;
  part?: number;
};
export type CreateTopicApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: AdminTopicItem;
};
export type CreateTopicApiArg = {
  id: string;
  createTopicDto: CreateTopicDto;
};
export type UpdateTopicApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminTopicItem;
};
export type UpdateTopicApiArg = {
  id: string;
  topicId: string;
  updateTopicDto: UpdateTopicDto;
};
export type DeleteTopicApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type DeleteTopicApiArg = {
  id: string;
  topicId: string;
};
export type ListQuestionsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionSummary[];
  meta: PaginationMetaDto;
};
export type ListQuestionsApiArg = {
  page?: number;
  limit?: number;
  skill?: Skill;
  part?: number;
  topicId?: string;
  type?: QuestionType;
  difficulty?: Difficulty;
  status?: QuestionStatus;
  /** Chỉ lấy câu thuộc nhóm này */
  groupId?: string;
  /** Tìm trong nội dung câu hỏi (không phân biệt hoa thường) */
  q?: string;
  /** true: chỉ câu do tôi tạo */
  mine?: boolean;
  sort?:
    | 'createdAt:desc'
    | 'createdAt:asc'
    | 'updatedAt:desc'
    | 'updatedAt:asc'
    | 'part:asc'
    | 'part:desc';
};
export type CreateQuestionApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: QuestionDetail;
};
export type CreateQuestionApiArg = CreateQuestionDto;
export type GetQuestionApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionDetail;
};
export type GetQuestionApiArg = string;
export type UpdateQuestionApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionDetail;
};
export type UpdateQuestionApiArg = {
  id: string;
  updateQuestionDto: UpdateQuestionDto;
};
export type DeleteQuestionApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type DeleteQuestionApiArg = string;
export type BulkDeleteQuestionsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: BulkDeleteResult;
};
export type BulkDeleteQuestionsApiArg = BulkIdsDto;
export type ListQuestionGroupsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionGroupSummary[];
  meta: PaginationMetaDto;
};
export type ListQuestionGroupsApiArg = {
  page?: number;
  limit?: number;
  skill?: Skill;
  part?: number;
  topicId?: string;
  status?: QuestionStatus;
  /** true: chỉ nhóm do tôi tạo */
  mine?: boolean;
};
export type CreateQuestionGroupApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: QuestionGroupDetail;
};
export type CreateQuestionGroupApiArg = CreateQuestionGroupDto;
export type GetQuestionGroupApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionGroupDetail;
};
export type GetQuestionGroupApiArg = string;
export type UpdateQuestionGroupApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionGroupDetail;
};
export type UpdateQuestionGroupApiArg = {
  id: string;
  updateQuestionGroupDto: UpdateQuestionGroupDto;
};
export type DeleteQuestionGroupApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type DeleteQuestionGroupApiArg = {
  id: string;
  /** true: xóa luôn các câu trong nhóm; false: nhóm còn câu thì không xóa được */
  withQuestions?: boolean;
};
export type BulkDeleteQuestionGroupsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: GroupBulkDeleteResult;
};
export type BulkDeleteQuestionGroupsApiArg = BulkDeleteGroupsDto;
export type UploadQuestionMediaApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionDetail;
};
export type UploadQuestionMediaApiArg = {
  id: string;
  /** audio hoặc image */
  kind: 'audio' | 'image';
  body: {
    /** audio: MP3 tối đa 20 MB · image: JPG, PNG, WebP tối đa 5 MB */
    file: Blob;
  };
};
export type RemoveQuestionMediaApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionDetail;
};
export type RemoveQuestionMediaApiArg = {
  id: string;
  /** audio hoặc image */
  kind: 'audio' | 'image';
};
export type UploadQuestionGroupMediaApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionGroupDetail;
};
export type UploadQuestionGroupMediaApiArg = {
  id: string;
  /** audio hoặc image */
  kind: 'audio' | 'image';
  body: {
    /** audio: MP3 tối đa 20 MB · image: JPG, PNG, WebP tối đa 5 MB */
    file: Blob;
  };
};
export type RemoveQuestionGroupMediaApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionGroupDetail;
};
export type RemoveQuestionGroupMediaApiArg = {
  id: string;
  /** audio hoặc image */
  kind: 'audio' | 'image';
};
export type GetQuestionImportTemplateApiResponse = /** status 200 Tệp .zip */ Blob;
export type GetQuestionImportTemplateApiArg = void;
export type PreviewQuestionImportApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ImportPreview;
};
export type PreviewQuestionImportApiArg = {
  /** Tệp .zip gồm questions.xlsx và thư mục media/, tối đa 100 MB */
  file: Blob;
};
export type ConfirmQuestionImportApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: ImportResult;
};
export type ConfirmQuestionImportApiArg = {
  token: string;
  confirmImportDto: ConfirmImportDto;
};
export type GetQuestionImportErrorsApiResponse = /** status 200 Tệp .xlsx */ Blob;
export type GetQuestionImportErrorsApiArg = string;
export type ListExamsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamSummary[];
  meta: PaginationMetaDto;
};
export type ListExamsApiArg = {
  page?: number;
  limit?: number;
  status?: ExamStatus;
  scoringScale?: ScoringScale;
  /** Tìm theo tên đề (không phân biệt hoa thường) */
  q?: string;
};
export type CreateExamApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type CreateExamApiArg = CreateExamDto;
export type GetExamApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type GetExamApiArg = string;
export type UpdateExamApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type UpdateExamApiArg = {
  id: string;
  updateExamDto: UpdateExamDto;
};
export type DeleteExamApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type DeleteExamApiArg = string;
export type BulkDeleteExamsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: BulkDeleteResult;
};
export type BulkDeleteExamsApiArg = BulkIdsDto;
export type AddSectionApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type AddSectionApiArg = {
  id: string;
  addExamSectionDto: AddExamSectionDto;
};
export type RemoveSectionApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type RemoveSectionApiArg = {
  id: string;
  sectionId: string;
};
export type AddQuestionsApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type AddQuestionsApiArg = {
  id: string;
  sectionId: string;
  addExamQuestionsDto: AddExamQuestionsDto;
};
export type RemoveQuestionApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type RemoveQuestionApiArg = {
  id: string;
  sectionId: string;
  examQuestionId: string;
};
export type GetAutoFillCoverageApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AutoFillCoverage;
};
export type GetAutoFillCoverageApiArg = string;
export type PreviewAutoFillApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AutoFillPreview;
};
export type PreviewAutoFillApiArg = {
  id: string;
  autoFillPreviewDto: AutoFillPreviewDto;
};
export type ApplyAutoFillApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type ApplyAutoFillApiArg = {
  id: string;
  autoFillApplyDto: AutoFillApplyDto;
};
export type ValidateExamApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamValidation;
};
export type ValidateExamApiArg = string;
export type PreviewExamApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamPaper;
};
export type PreviewExamApiArg = string;
export type PublishExamApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type PublishExamApiArg = string;
export type UnpublishExamApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamDetail;
};
export type UnpublishExamApiArg = string;
export type ListPublishedExamsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamCatalogItem[];
  meta: PaginationMetaDto;
};
export type ListPublishedExamsApiArg = {
  page?: number;
  limit?: number;
  scoringScale?: ScoringScale;
  /** Đề có Part của kỹ năng này */
  skill?: Skill;
  /** Tìm theo tên đề (không phân biệt hoa thường) */
  q?: string;
};
export type GetPublishedExamApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamCatalogDetail;
};
export type GetPublishedExamApiArg = string;
export type StartAttemptApiResponse =
  | /** status 200 Làm tiếp bài đang dở (resumed = true) */ {
      success: true;
      status: number;
      data: AttemptDetail;
    }
  | /** status 201 Tạo lượt mới */ {
      success: true;
      status: number;
      data: AttemptDetail;
    };
export type StartAttemptApiArg = {
  id: string;
  startAttemptDto: StartAttemptDto;
};
export type ListInProgressAttemptsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: InProgressAttempt[];
};
export type ListInProgressAttemptsApiArg = void;
export type ListAttemptHistoryApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AttemptHistoryItem[];
  meta: PaginationMetaDto;
};
export type ListAttemptHistoryApiArg = {
  page?: number;
  limit?: number;
  /** Chỉ bài của đề này */
  examId?: string;
  mode?: AttemptMode;
  sort?: 'submittedAt:desc' | 'submittedAt:asc';
};
export type GetAttemptReviewApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AttemptReview;
};
export type GetAttemptReviewApiArg = string;
export type GetAttemptApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AttemptDetail;
};
export type GetAttemptApiArg = string;
export type SaveAnswerApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: SaveAnswerResult;
};
export type SaveAnswerApiArg = {
  id: string;
  examQuestionId: string;
  saveAnswerDto: SaveAnswerDto;
};
export type SaveRecordingApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: SaveRecordingResult;
};
export type SaveRecordingApiArg = {
  id: string;
  examQuestionId: string;
  body: {
    /** Bài nói đã ghi âm */
    file: Blob;
  };
};
export type SaveAudioPlayApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AttemptAudioPlayItem;
};
export type SaveAudioPlayApiArg = {
  id: string;
  audioId: string;
  saveAudioPlayDto: SaveAudioPlayDto;
};
export type SyncAnswersApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: SyncAnswersResult;
};
export type SyncAnswersApiArg = {
  id: string;
  syncAnswersDto: SyncAnswersDto;
};
export type SubmitAttemptApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AttemptResult;
};
export type SubmitAttemptApiArg = string;
export type CancelAttemptApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type CancelAttemptApiArg = string;
export type RegradeAssessmentApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionAssessment;
};
export type RegradeAssessmentApiArg = {
  id: string;
  assessmentId: string;
};
export type RequestAssessmentReviewApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AssessmentReviewRequest;
};
export type RequestAssessmentReviewApiArg = {
  id: string;
  assessmentId: string;
  requestReviewDto: RequestReviewDto;
};
export type ListTeacherAssessmentsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: TeacherReviewItem[];
  meta: PaginationMetaDto;
};
export type ListTeacherAssessmentsApiArg = {
  page?: number;
  limit?: number;
  /** WAITING: chờ chấm (AI lỗi, học viên yêu cầu) · REVIEWED: giáo viên đã chấm */
  tab?: 'WAITING' | 'REVIEWED';
  /** ALL: mọi đề · MINE: chỉ đề do tôi soạn */
  scope?: 'ALL' | 'MINE';
  skill?: Skill;
};
export type GetNextCalibrationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: CalibrationSample;
};
export type GetNextCalibrationApiArg = {
  scope?: 'ALL' | 'MINE';
  skill?: Skill;
};
export type GetAssessmentAgreementApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AgreementStats;
};
export type GetAssessmentAgreementApiArg = {
  scope?: 'ALL' | 'MINE';
  /** BLIND: chỉ câu chấm đối chiếu (không thấy điểm AI, mẫu không lệch) · ALL: mọi câu có cả bản AI và giáo viên */
  sample?: 'BLIND' | 'ALL';
};
export type GetTeacherAssessmentApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: TeacherReviewDetail;
};
export type GetTeacherAssessmentApiArg = {
  answerId: string;
  /** true: chấm đối chiếu, ẩn bản AI (điểm, tiêu chí, transcript) khi giáo viên chưa chấm câu này */
  blind?: 'true' | 'false';
};
export type GradeTeacherAssessmentApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: TeacherReviewDetail;
};
export type GradeTeacherAssessmentApiArg = {
  answerId: string;
  gradeAnswerDto: GradeAnswerDto;
};
export type GetScoreTrendApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ScoreTrend;
};
export type GetScoreTrendApiArg =
  | /** 30d, 90d, 1y: 30 ngày, 90 ngày, 1 năm gần nhất · all: toàn bộ */ (
      '30d' | '90d' | '1y' | 'all'
    )
  | undefined;
export type GetProgressSkillsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ProgressSkills;
};
export type GetProgressSkillsApiArg = ('30d' | '90d' | '1y' | 'all') | undefined;
export type GetAbilityStatsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AbilityStats;
};
export type GetAbilityStatsApiArg = void;
export type GetAiExplanationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AiExplanation;
};
export type GetAiExplanationApiArg = {
  id: string;
  examQuestionId: string;
};
export type GetMyAiQuotasApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AiQuotas;
};
export type GetMyAiQuotasApiArg = void;
export type RequestAnalysisApiResponse = /** status 202 Thành công */ {
  success: true;
  status: number;
  data: AiAnalysisRequest;
};
export type RequestAnalysisApiArg = void;
export type GetLatestAnalysisApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AiAnalysisLatest;
};
export type GetLatestAnalysisApiArg = void;
export type GetAnalysisApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AiAnalysisView;
};
export type GetAnalysisApiArg = string;
export type GetRecommendationsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: PracticeRecommendations;
};
export type GetRecommendationsApiArg = void;
export type CreatePracticeSetApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: PracticeSetCreated;
};
export type CreatePracticeSetApiArg = CreatePracticeSetDto;
export type ListPracticeSetsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: PracticeSetItem[];
  meta: PaginationMetaDto;
};
export type ListPracticeSetsApiArg = {
  page?: number;
  limit?: number;
};
export type DiscardPracticeSetApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: PracticeSetDiscarded;
};
export type DiscardPracticeSetApiArg = string;
export type GetKnowledgeStatsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: KnowledgeStats;
};
export type GetKnowledgeStatsApiArg = void;
export type SearchKnowledgeApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: KnowledgeSearchResult;
};
export type SearchKnowledgeApiArg = SearchKnowledgeDto;
export type ListKnowledgeNotesApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: KnowledgeNoteItem[];
  meta: PaginationMetaDto;
};
export type ListKnowledgeNotesApiArg = {
  page?: number;
  limit?: number;
  /** Tìm theo tiêu đề (không phân biệt hoa thường) */
  q?: string;
  category?: KnowledgeNoteCategory;
  skill?: Skill;
  status?: KnowledgeNoteStatus;
};
export type CreateKnowledgeNoteApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: KnowledgeNoteDetail;
};
export type CreateKnowledgeNoteApiArg = CreateKnowledgeNoteDto;
export type GetKnowledgeNoteApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: KnowledgeNoteDetail;
};
export type GetKnowledgeNoteApiArg = string;
export type UpdateKnowledgeNoteApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: KnowledgeNoteDetail;
};
export type UpdateKnowledgeNoteApiArg = {
  id: string;
  updateKnowledgeNoteDto: UpdateKnowledgeNoteDto;
};
export type DeleteKnowledgeNoteApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type DeleteKnowledgeNoteApiArg = string;
export type RetryKnowledgeNoteApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: KnowledgeNoteDetail;
};
export type RetryKnowledgeNoteApiArg = string;
export type GetChatStatusApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatStatus;
};
export type GetChatStatusApiArg = void;
export type OpenChatConversationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatConversationDetail;
};
export type OpenChatConversationApiArg = OpenChatConversationDto;
export type ListChatConversationsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatConversationItem[];
  meta: PaginationMetaDto;
};
export type ListChatConversationsApiArg = {
  page?: number;
  limit?: number;
};
export type GetChatConversationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatConversationDetail;
};
export type GetChatConversationApiArg = string;
export type RenameChatConversationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatConversationItem;
};
export type RenameChatConversationApiArg = {
  id: string;
  renameChatConversationDto: RenameChatConversationDto;
};
export type DeleteChatConversationApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: object | null;
};
export type DeleteChatConversationApiArg = string;
export type ListChatMessagesApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatMessagePage;
};
export type ListChatMessagesApiArg = {
  id: string;
  /** Lấy các tin cũ hơn tin có seq này */
  before?: number;
  limit?: number;
};
export type SendChatMessageApiResponse = /** status 201 Thành công */ {
  success: true;
  status: number;
  data: ChatExchange;
};
export type SendChatMessageApiArg = {
  id: string;
  sendChatMessageDto: SendChatMessageDto;
};
export type StopChatReplyApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatMessageItem;
};
export type StopChatReplyApiArg = {
  id: string;
  messageId: string;
};
export type RetryChatReplyApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatExchange;
};
export type RetryChatReplyApiArg = {
  id: string;
  messageId: string;
};
export type GetChatNoteSourceApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ChatNoteSource;
};
export type GetChatNoteSourceApiArg = string;
export type ListAdminUsersApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminUserListItem[];
  meta: PaginationMetaDto;
};
export type ListAdminUsersApiArg = {
  page?: number;
  limit?: number;
  /** Tìm theo họ tên hoặc email (không phân biệt hoa thường) */
  q?: string;
  role?: ManagedRole;
  status?: UserStatus;
  sort?:
    | 'createdAt:desc'
    | 'createdAt:asc'
    | 'lastLoginAt:desc'
    | 'lastLoginAt:asc'
    | 'fullName:asc'
    | 'fullName:desc'
    | 'email:asc'
    | 'email:desc';
};
export type ExportAdminUsersApiResponse = /** status 200 Tệp .csv hoặc .xlsx */ Blob;
export type ExportAdminUsersApiArg = ExportAdminUsersDto;
export type GetAdminUserApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminUserDetail;
};
export type GetAdminUserApiArg = string;
export type UpdateAdminUserApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminUserDetail;
};
export type UpdateAdminUserApiArg = {
  id: string;
  adminUpdateUserDto: AdminUpdateUserDto;
};
export type LockAdminUserApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminUserDetail;
};
export type LockAdminUserApiArg = {
  id: string;
  lockUserDto: LockUserDto;
};
export type UnlockAdminUserApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminUserDetail;
};
export type UnlockAdminUserApiArg = string;
export type GetAdminUserLoginHistoryApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: LoginHistoryItem[];
  meta: PaginationMetaDto;
};
export type GetAdminUserLoginHistoryApiArg = {
  id: string;
  page?: number;
  limit?: number;
};
export type ListAuditLogsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AuditLogListItem[];
  meta: PaginationMetaDto;
};
export type ListAuditLogsApiArg = {
  page?: number;
  limit?: number;
  /** Từ thời điểm (ISO 8601, tính cả mốc này) */
  from?: string;
  /** Đến thời điểm (ISO 8601, tính cả mốc này) */
  to?: string;
  /** Người thực hiện */
  actorId?: string;
  /** Tìm người thực hiện theo họ tên hoặc email */
  q?: string;
  /** Hành động, ví dụ user.lock */
  action?: string;
  /** Loại đối tượng, ví dụ user */
  entity?: string;
  /** Mã đối tượng bị tác động */
  entityId?: string;
  sort?: 'createdAt:desc' | 'createdAt:asc';
};
export type GetAuditLogFiltersApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AuditLogFilterOptions;
};
export type GetAuditLogFiltersApiArg = void;
export type ExportAuditLogsApiResponse = /** status 200 Tệp .csv hoặc .xlsx */ Blob;
export type ExportAuditLogsApiArg = ExportAuditLogsDto;
export type GetAuditLogApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AuditLogDetail;
};
export type GetAuditLogApiArg = string;
export type GetOverviewApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: DashboardOverview;
};
export type GetOverviewApiArg = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
};
export type GetTrendsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: DashboardTrends;
};
export type GetTrendsApiArg = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  /** Gom số liệu theo ngày hoặc theo tuần (tuần bắt đầu thứ Hai) */
  granularity?: 'day' | 'week';
};
export type RefreshDashboardApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: DashboardRefreshResult;
};
export type RefreshDashboardApiArg = void;
export type GetAiUsageApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AiUsageStats;
};
export type GetAiUsageApiArg = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  /** Gom số liệu theo ngày hoặc theo tuần (tuần bắt đầu thứ Hai) */
  granularity?: 'day' | 'week';
};
export type GetAiTodayApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AiTodayStats;
};
export type GetAiTodayApiArg = void;
export type GetStudentActivityReportApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: StudentActivityReport;
};
export type GetStudentActivityReportApiArg = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  /** Gom số liệu theo ngày hoặc theo tuần (tuần bắt đầu thứ Hai) */
  granularity?: 'day' | 'week';
};
export type ListStudentActivityApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: StudentActivityRow[];
  meta: PaginationMetaDto;
};
export type ListStudentActivityApiArg = {
  page?: number;
  limit?: number;
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  /** Gom số liệu theo ngày hoặc theo tuần (tuần bắt đầu thứ Hai) */
  granularity?: 'day' | 'week';
  /** Tìm theo họ tên hoặc email */
  q?: string;
  /** active: có nộp bài trong kỳ · inactive: không nộp bài nào · all: tất cả */
  activity?: StudentActivity;
  sort?: StudentActivitySort;
};
export type ExportStudentActivityApiResponse = /** status 200 Tệp .csv hoặc .xlsx */ Blob;
export type ExportStudentActivityApiArg = ExportStudentActivityDto;
export type GetContentUsageReportApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ContentUsageReport;
};
export type GetContentUsageReportApiArg = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
};
export type ListExamUsageApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: ExamUsageRow[];
  meta: PaginationMetaDto;
};
export type ListExamUsageApiArg = {
  page?: number;
  limit?: number;
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  /** Gom số liệu theo ngày hoặc theo tuần (tuần bắt đầu thứ Hai) */
  granularity?: 'day' | 'week';
  /** Tìm theo tên đề */
  q?: string;
  scale?: ScoringScale;
  sort?: ExamUsageSort;
};
export type ListQuestionUsageApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: QuestionUsageRow[];
  meta: PaginationMetaDto;
};
export type ListQuestionUsageApiArg = {
  page?: number;
  limit?: number;
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  /** Gom số liệu theo ngày hoặc theo tuần (tuần bắt đầu thứ Hai) */
  granularity?: 'day' | 'week';
  skill?: Skill;
  /** Part trong kỹ năng */
  part?: number;
  /** scorePercent:asc: câu nhiều học viên sai nhất trước */
  sort?: QuestionUsageSort;
};
export type ExportContentUsageApiResponse = /** status 200 Tệp .csv hoặc .xlsx */ Blob;
export type ExportContentUsageApiArg = ExportContentUsageDto;
export type GetAiContentReportApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AiContentReport;
};
export type GetAiContentReportApiArg = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
};
export type ExportAiContentApiResponse = /** status 200 Tệp .csv hoặc .xlsx */ Blob;
export type ExportAiContentApiArg = ExportAiContentDto;
export type GetAdminSettingsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminSettings;
};
export type GetAdminSettingsApiArg = void;
export type GetRecordingImpactApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: RecordingImpact;
};
export type GetRecordingImpactApiArg = number;
export type UpdateScoringSettingsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminSettings;
};
export type UpdateScoringSettingsApiArg = UpdateScoringSettingsDto;
export type UpdateAiSettingsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminSettings;
};
export type UpdateAiSettingsApiArg = UpdateAiSettingsDto;
export type UpdateRecordingSettingsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminSettings;
};
export type UpdateRecordingSettingsApiArg = UpdateRecordingSettingsDto;
export type ResetSettingsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminSettings;
};
export type ResetSettingsApiArg = {
  group: SettingGroup;
  resetSettingsDto: ResetSettingsDto;
};
export type GetPublicSettingsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: PublicSettings;
};
export type GetPublicSettingsApiArg = void;
export type ListAdminRolesApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: AdminRoleItem[];
};
export type ListAdminRolesApiArg = void;
export type GetRolePermissionsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: RolePermissionMatrix;
};
export type GetRolePermissionsApiArg = string;
export type UpdateRolePermissionsApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: RolePermissionMatrix;
};
export type UpdateRolePermissionsApiArg = {
  id: string;
  updateRolePermissionsDto: UpdateRolePermissionsDto;
};
export type GetTeacherOverviewApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: TeacherDashboardOverview;
};
export type GetTeacherOverviewApiArg = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
};
export type RefreshTeacherDashboardApiResponse = /** status 200 Thành công */ {
  success: true;
  status: number;
  data: TeacherDashboardRefreshResult;
};
export type RefreshTeacherDashboardApiArg = void;
export type UserStatus = 'PENDING_VERIFICATION' | 'PENDING_APPROVAL' | 'ACTIVE' | 'LOCKED';
export type RegisterResult = {
  id: string;
  email: string;
  status: UserStatus;
};
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VERSION_CONFLICT'
  | 'GONE'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNPROCESSABLE_ENTITY'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL_SERVER_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_EMAIL_NOT_VERIFIED'
  | 'AUTH_ACCOUNT_PENDING_APPROVAL'
  | 'AUTH_ACCOUNT_LOCKED'
  | 'AUTH_REFRESH_TOKEN_INVALID'
  | 'AUTH_EMAIL_ALREADY_EXISTS'
  | 'AUTH_TOKEN_INVALID'
  | 'AUTH_TOO_MANY_LOGIN_ATTEMPTS'
  | 'AUTH_CURRENT_PASSWORD_INCORRECT'
  | 'AUTH_PASSWORD_NOT_SET'
  | 'AUTH_PASSWORD_CHANGE_REQUIRED'
  | 'AUTH_GOOGLE_DISABLED'
  | 'AUTH_GOOGLE_FAILED'
  | 'AUTH_GOOGLE_EMAIL_UNVERIFIED'
  | 'AUTH_GOOGLE_STUDENT_ONLY'
  | 'USER_NOT_FOUND'
  | 'ADMIN_ACCOUNT_PROTECTED'
  | 'USER_ALREADY_LOCKED'
  | 'USER_NOT_LOCKED'
  | 'AUDIT_LOG_NOT_FOUND'
  | 'AUDIT_EXPORT_TOO_LARGE'
  | 'EXPORT_TOO_LARGE'
  | 'SETTING_GROUP_NOT_FOUND'
  | 'ROLE_NOT_FOUND'
  | 'ROLE_PERMISSIONS_FIXED'
  | 'STORAGE_UNAVAILABLE'
  | 'AVATAR_INVALID_IMAGE'
  | 'MEDIA_LINK_INVALID'
  | 'MEDIA_RANGE_NOT_SATISFIABLE'
  | 'MEDIA_INVALID_FILE'
  | 'SUBJECT_NOT_FOUND'
  | 'SUBJECT_CODE_EXISTS'
  | 'SUBJECT_IN_USE'
  | 'SUBJECT_PROTECTED'
  | 'TOPIC_NOT_FOUND'
  | 'TOPIC_NAME_EXISTS'
  | 'TOPIC_IN_USE'
  | 'TOPICS_NOT_SUPPORTED'
  | 'QUESTION_NOT_FOUND'
  | 'QUESTION_GROUP_NOT_FOUND'
  | 'QUESTION_GROUP_NOT_EMPTY'
  | 'QUESTION_GROUP_ORDER_TAKEN'
  | 'QUESTION_CODE_TAKEN'
  | 'QUESTION_IN_PUBLISHED_EXAM'
  | 'QUESTION_IN_ACTIVE_ATTEMPT'
  | 'QUESTION_OPTION_IN_USE'
  | 'QUESTION_IMPORT_INVALID_FILE'
  | 'QUESTION_IMPORT_NOT_FOUND'
  | 'QUESTION_IMPORT_HAS_ERRORS'
  | 'QUESTION_IMPORT_IN_PROGRESS'
  | 'EXAM_NOT_FOUND'
  | 'EXAM_SECTION_NOT_FOUND'
  | 'EXAM_QUESTION_NOT_FOUND'
  | 'EXAM_PUBLISHED'
  | 'EXAM_SECTION_EXISTS'
  | 'EXAM_QUESTION_DUPLICATE'
  | 'EXAM_NOT_PUBLISHABLE'
  | 'ATTEMPT_NOT_FOUND'
  | 'ATTEMPT_IN_PROGRESS'
  | 'ATTEMPT_LIMIT_REACHED'
  | 'ATTEMPT_PART_PRACTICE_DISABLED'
  | 'ATTEMPT_NOT_IN_PROGRESS'
  | 'ATTEMPT_EXPIRED'
  | 'ATTEMPT_QUESTION_NOT_FOUND'
  | 'ATTEMPT_AUDIO_NOT_FOUND'
  | 'ATTEMPT_NOT_SUBMITTED'
  | 'VOICE_CONSENT_REQUIRED'
  | 'ATTEMPT_RECORDING_INVALID'
  | 'ATTEMPT_RECORDING_TOO_LONG'
  | 'ASSESSMENT_NOT_FOUND'
  | 'ASSESSMENT_NOT_FAILED'
  | 'ASSESSMENT_REGRADE_LIMIT'
  | 'ASSESSMENT_RECORDING_MISSING'
  | 'ASSESSMENT_TEACHER_REVIEWED'
  | 'ASSESSMENT_NOT_GRADED'
  | 'ASSESSMENT_REVIEW_ALREADY_REQUESTED'
  | 'ASSESSMENT_SCORE_OUT_OF_RANGE'
  | 'AI_QUOTA_EXCEEDED'
  | 'AI_UNAVAILABLE'
  | 'AI_EXPLANATION_NOT_SUPPORTED'
  | 'ANALYSIS_NOT_ENOUGH_DATA'
  | 'ANALYSIS_NOT_FOUND'
  | 'PRACTICE_SET_NOT_FOUND'
  | 'PRACTICE_SET_IN_PROGRESS'
  | 'PRACTICE_SET_DAILY_LIMIT'
  | 'PRACTICE_SET_NOT_ENOUGH_QUESTIONS'
  | 'NOTIFICATION_NOT_FOUND'
  | 'TEACHER_APPLICATION_NOT_FOUND'
  | 'TEACHER_APPLICATION_ALREADY_REVIEWED'
  | 'TEACHER_APPLICATION_EMAIL_UNVERIFIED'
  | 'TEACHER_APPLICATION_PENDING_EXISTS'
  | 'TEACHER_APPLICATION_NOT_RESUBMITTABLE'
  | 'KNOWLEDGE_NOTE_NOT_FOUND'
  | 'CHAT_CONVERSATION_NOT_FOUND'
  | 'CHAT_MESSAGE_NOT_FOUND'
  | 'CHAT_LOCKED_BY_EXAM'
  | 'CHAT_LOCKED_BY_PRACTICE'
  | 'CHAT_REPLY_IN_PROGRESS'
  | 'CHAT_MESSAGE_NOT_RETRYABLE';
export type FieldErrorDto = {
  /** Trường lỗi, trường lồng nhau dạng address.city */
  field: string;
  message: string;
};
export type ErrorBodyDto = {
  code: ErrorCode;
  message: string;
  /** VALIDATION_ERROR: danh sách lỗi theo trường. Mã khác có thể chứa dữ liệu riêng, ví dụ { retryAfterSeconds } */
  details?: FieldErrorDto[];
};
export type ErrorEnvelopeDto = {
  success: false;
  /** Luôn trùng HTTP status code */
  status: number;
  error: ErrorBodyDto;
};
export type RegisterDto = {
  fullName: string;
  email: string;
  /** Mật khẩu dài 8-72 ký tự, gồm ít nhất một chữ hoa, một chữ thường và một chữ số */
  password: string;
  confirmPassword: string;
  /** Đồng ý Điều khoản sử dụng và Chính sách xử lý dữ liệu cá nhân */
  acceptTerms: boolean;
};
export type RegisterTeacherDto = {
  fullName: string;
  email: string;
  /** Mật khẩu dài 8-72 ký tự, gồm ít nhất một chữ hoa, một chữ thường và một chữ số */
  password: string;
  confirmPassword: string;
  /** Đồng ý Điều khoản sử dụng và Chính sách xử lý dữ liệu cá nhân */
  acceptTerms: boolean;
  organization: string;
  specialization: string;
};
export type VerifyEmailResult = {
  /** Trạng thái tài khoản sau khi xác minh: học viên → ACTIVE, giáo viên chưa được duyệt → PENDING_APPROVAL (FE báo hồ sơ đang chờ duyệt thay vì mời đăng nhập) */
  status: UserStatus;
};
export type VerifyEmailDto = {
  /** Token trong liên kết xác minh (phần sau "token=") */
  token: string;
};
export type EmailDto = {
  email: string;
};
export type ResetPasswordDto = {
  /** Token trong liên kết đặt lại mật khẩu (phần sau "token=") */
  token: string;
  /** Mật khẩu dài 8-72 ký tự, gồm ít nhất một chữ hoa, một chữ thường và một chữ số */
  newPassword: string;
  confirmPassword: string;
};
export type RoleCode = 'STUDENT' | 'TEACHER' | 'ADMIN';
export type AuthSessionUser = {
  id: string;
  email: string;
  fullName: string;
  /** Ảnh đại diện; tài khoản Google lấy ảnh từ Google, null thì FE hiện chữ cái đầu */
  avatarUrl: string | null;
  role: RoleCode;
  /** true: FE chuyển thẳng tới trang Đổi mật khẩu (admin mặc định từ seed) */
  mustChangePassword: boolean;
  /** true: giáo viên chưa được admin duyệt, phiên hạn chế; FE chỉ cho vào trang trạng thái hồ sơ, các API khác trả 403 AUTH_ACCOUNT_PENDING_APPROVAL */
  pendingApproval: boolean;
  /** Mã quyền theo ma trận quyền (<phân hệ>.<hành động>), FE dùng để ẩn menu, nút. Lấy lại mỗi lần refresh (tải lại trang); backend vẫn kiểm tra từng request */
  permissions: string[];
};
export type AuthSession = {
  accessToken: string;
  /** Số giây access token còn hiệu lực, FE dùng để biết khi nào cần làm mới */
  expiresIn: number;
  user: AuthSessionUser;
};
export type LoginDto = {
  email: string;
  password: string;
};
export type TeacherApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type CredentialFileView = {
  /** Mã tệp, gửi trong keepFileIds để giữ lại tệp này khi gửi lại hồ sơ */
  id: string;
  /** Tên tệp gốc lúc tải lên */
  name: string;
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png';
  /** Dung lượng (byte) */
  size: number;
  /** URL có chữ ký, hết hạn sau khoảng 30 phút; hết hạn thì tải lại hồ sơ để lấy URL mới */
  url: string;
};
export type MyTeacherApplication = {
  id: string;
  status: TeacherApplicationStatus;
  organization: string;
  specialization: string;
  credentialFiles: CredentialFileView[];
  /** Lý do từ chối, chỉ có khi status = REJECTED */
  rejectReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
};
export type ResubmitApplicationDto = {
  organization: string;
  specialization: string;
  /** Mã các tệp của lần bị từ chối gần nhất muốn giữ lại (id trong credentialFiles). Gửi lặp lại trường cho nhiều tệp; tổng tệp giữ lại và tệp mới tối đa 3 */
  keepFileIds?: string[];
};
export type ApplicationTeacher = {
  /** Mã người dùng của giáo viên */
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  /** Trạng thái tài khoản (khác trạng thái hồ sơ): LOCKED vẫn duyệt được */
  status: UserStatus;
};
export type AdminTeacherApplicationListItem = {
  id: string;
  status: TeacherApplicationStatus;
  organization: string;
  specialization: string;
  /** Số tệp minh chứng đã gửi */
  fileCount: number;
  submittedAt: string;
  reviewedAt: string | null;
  teacher: ApplicationTeacher;
};
export type PaginationMetaDto = {
  page: number;
  limit: number;
  total: number;
  /** 0 khi không có bản ghi nào */
  totalPages: number;
};
export type TeacherApplicationQueue = 'PENDING' | 'REVIEWED';
export type ApplicationReviewer = {
  id: string;
  fullName: string;
};
export type ApplicationTeacherDetail = {
  /** Mã người dùng của giáo viên */
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  /** Trạng thái tài khoản (khác trạng thái hồ sơ): LOCKED vẫn duyệt được */
  status: UserStatus;
  emailVerifiedAt: string | null;
  /** Ngày đăng ký tài khoản */
  createdAt: string;
};
export type AdminTeacherApplicationDetail = {
  id: string;
  status: TeacherApplicationStatus;
  organization: string;
  specialization: string;
  /** URL có chữ ký, hạn khoảng 30 phút */
  credentialFiles: CredentialFileView[];
  /** Chỉ có khi status = REJECTED */
  rejectReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  /** Admin đã duyệt/từ chối; null khi chưa xét hoặc tài khoản admin đó đã bị xóa */
  reviewer: ApplicationReviewer | null;
  /** true: đang chờ và giáo viên đã xác minh email, admin duyệt/từ chối được */
  reviewable: boolean;
  teacher: ApplicationTeacherDetail;
  /** Các lần gửi khác của giáo viên này, mới nhất trước */
  otherApplications: MyTeacherApplication[];
};
export type RejectApplicationDto = {
  reason: string;
};
export type NotificationType =
  | 'ATTEMPT_GRADED'
  | 'ATTEMPT_AUTO_SUBMITTED'
  | 'GRADING_FAILED'
  | 'TEACHER_REVIEWED'
  | 'TEACHER_APPLICATION_SUBMITTED';
export type NotificationData = {
  /** Bài làm liên quan (trang kết quả, xem lại) */
  attemptId?: string;
  /** Hồ sơ giáo viên liên quan (trang duyệt hồ sơ của admin) */
  applicationId?: string;
};
export type NotificationItem = {
  id: string;
  /** ATTEMPT_GRADED: AI chấm xong, bài đã có điểm · ATTEMPT_AUTO_SUBMITTED: hết giờ, hệ thống tự nộp · GRADING_FAILED: có câu Speaking/Writing chấm lỗi, cần bấm "Chấm lại" · TEACHER_REVIEWED: giáo viên chấm lại một câu · TEACHER_APPLICATION_SUBMITTED (gửi admin): có hồ sơ giáo viên mới chờ duyệt */
  type: NotificationType;
  title: string;
  message: string;
  data: NotificationData | null;
  /** null: chưa đọc */
  readAt: string | null;
  createdAt: string;
};
export type UnreadNotificationCount = {
  count: number;
};
export type Level = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type StudentProfile = {
  currentLevel: Level | null;
  currentScore: number | null;
  targetScore: number | null;
  /** Lúc đồng ý cho ghi âm và xử lý giọng nói (D19); null: chưa làm được Speaking */
  voiceConsentAt: string | null;
};
export type MeProfile = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: RoleCode;
  status: UserStatus;
  mustChangePassword: boolean;
  /** false: tài khoản chỉ đăng nhập bằng Google, chưa đặt mật khẩu */
  hasPassword: boolean;
  /** true: đã liên kết đăng nhập bằng Google */
  googleLinked: boolean;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** null với giáo viên và admin */
  student: StudentProfile | null;
};
export type UpdateProfileDto = {
  fullName?: string;
  /** Điểm TOEIC Listening + Reading mục tiêu, bước 5 điểm (chỉ học viên) */
  targetScore?: number;
};
export type LoginHistoryItem = {
  id: string;
  success: boolean;
  /** Mã lý do khi thất bại, ví dụ INVALID_PASSWORD, TOO_MANY_ATTEMPTS; null khi thành công */
  failureReason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
};
export type ChangePasswordDto = {
  currentPassword: string;
  /** Mật khẩu dài 8-72 ký tự, gồm ít nhất một chữ hoa, một chữ thường và một chữ số */
  newPassword: string;
  confirmPassword: string;
};
export type SubjectCategory = 'TOEIC' | 'IELTS';
export type SubjectItem = {
  id: string;
  code: string;
  name: string;
  category: SubjectCategory;
};
export type Skill = 'LISTENING' | 'READING' | 'SPEAKING' | 'WRITING';
export type TopicItem = {
  id: string;
  skill: Skill;
  /** Các Part dùng được chủ đề này */
  parts: number[];
  name: string;
  description: string | null;
};
export type AdminSubjectItem = {
  id: string;
  code: string;
  name: string;
  category: SubjectCategory;
  /** false: đang ẩn */
  isActive: boolean;
  /** Chương trình hệ thống (TOEIC): không ẩn, không xóa được */
  isProtected: boolean;
  topicCount: number;
  /** Đề thi chưa xóa */
  examCount: number;
  /** Câu hỏi chưa xóa thuộc các chủ đề của chương trình */
  questionCount: number;
  createdAt: string;
  /** Gửi lại trong PATCH để kiểm tra xung đột */
  updatedAt: string;
};
export type CreateSubjectDto = {
  /** Chữ hoa, số, gạch dưới; không đổi được sau khi tạo (dùng trong tệp nhập câu hỏi) */
  code: string;
  name: string;
  category: SubjectCategory;
};
export type UpdateSubjectDto = {
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
  name?: string;
  /** false: ẩn khỏi danh sách công khai, không chọn được khi tạo đề, câu hỏi */
  isActive?: boolean;
};
export type AdminTopicItem = {
  id: string;
  skill: Skill;
  parts: number[];
  name: string;
  description: string | null;
  /** Câu hỏi chưa xóa dùng chủ đề này */
  questionCount: number;
  /** Nhóm câu chưa xóa dùng chủ đề này */
  groupCount: number;
  createdAt: string;
  /** Gửi lại trong PATCH để kiểm tra xung đột */
  updatedAt: string;
};
export type CreateTopicDto = {
  name: string;
  skill: Skill;
  /** Part dùng được chủ đề, phải thuộc kỹ năng (Listening 1–4, Reading 5–7…) */
  parts: number[];
  description?: string | null;
};
export type UpdateTopicDto = {
  name?: string;
  skill?: Skill;
  /** Part dùng được chủ đề, phải thuộc kỹ năng (Listening 1–4, Reading 5–7…) */
  parts?: number[];
  description?: string | null;
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
};
export type TopicRef = {
  id: string;
  name: string;
};
export type AuthorRef = {
  id: string;
  fullName: string;
};
export type QuestionType =
  'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'SPOKEN_RESPONSE' | 'WRITTEN_RESPONSE';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type QuestionStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE';
export type QuestionSummary = {
  id: string;
  /** Mã câu trong tệp nhập; câu tạo bằng form thì null */
  code: string | null;
  topic: TopicRef;
  author: AuthorRef;
  groupId: string | null;
  orderInGroup: number | null;
  type: QuestionType;
  skill: Skill;
  part: number;
  difficulty: Difficulty;
  status: QuestionStatus;
  content: string;
  createdAt: string;
  /** Gửi lại nguyên giá trị này khi PATCH để kiểm tra xung đột (khóa lạc quan) */
  updatedAt: string;
};
export type ContentLockReason = 'PUBLISHED_EXAM' | 'ACTIVE_ATTEMPT';
export type LockedExamRef = {
  id: string;
  title: string;
};
export type ContentLock = {
  /** PUBLISHED_EXAM: nằm trong đề đang xuất bản · ACTIVE_ATTEMPT: đề đã gỡ nhưng còn bài làm cả đề đang dở */
  reason: ContentLockReason;
  /** Các đề đang khóa câu */
  exams: LockedExamRef[];
};
export type QuestionOptionItem = {
  id: string;
  label: string;
  content: string;
  isCorrect: boolean;
};
export type QuestionDetail = {
  id: string;
  /** Mã câu trong tệp nhập; câu tạo bằng form thì null */
  code: string | null;
  topic: TopicRef;
  author: AuthorRef;
  groupId: string | null;
  orderInGroup: number | null;
  type: QuestionType;
  skill: Skill;
  part: number;
  difficulty: Difficulty;
  status: QuestionStatus;
  content: string;
  createdAt: string;
  /** Gửi lại nguyên giá trị này khi PATCH để kiểm tra xung đột (khóa lạc quan) */
  updatedAt: string;
  /** Khác null: không sửa được nội dung, phương án, đáp án đúng, loại câu, Part, nhóm, thời gian Speaking, âm thanh, hình ảnh; vẫn sửa được giải thích, bài mẫu, chủ đề, độ khó, trạng thái */
  lock: ContentLock | null;
  explanation: string | null;
  sampleAnswer: string | null;
  prepSeconds: number | null;
  responseSeconds: number | null;
  /** Key trong kho tệp, gán khi nhập .zip */
  audioKey: string | null;
  /** Key trong kho tệp, gán khi nhập .zip */
  imageKey: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  audioUrl: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  imageUrl: string | null;
  /** Rỗng với câu trả lời mở */
  options: QuestionOptionItem[];
};
export type QuestionOptionDto = {
  /** Theo thứ tự hiển thị: A, B, C, D */
  label: string;
  content: string;
  isCorrect: boolean;
};
export type CreateQuestionDto = {
  /** Lấy từ GET /subjects/{id}/topics?skill=&part= */
  topicId: string;
  skill: Skill;
  /** LR 1–7; Speaking 1–5; Writing 1–3 */
  part: number;
  type: QuestionType;
  difficulty: Difficulty;
  status?: QuestionStatus;
  content: string;
  explanation?: string | null;
  /** Bắt buộc với Speaking, Writing; bỏ trống với câu trắc nghiệm */
  sampleAnswer?: string | null;
  prepSeconds?: number | null;
  responseSeconds?: number | null;
  groupId?: string | null;
  orderInGroup?: number | null;
  /** Câu trắc nghiệm: đủ số phương án của Part, đúng 1 đáp án đúng. Câu mở: bỏ trống */
  options?: QuestionOptionDto[];
};
export type UpdateQuestionDto = {
  /** Lấy từ GET /subjects/{id}/topics?skill=&part= */
  topicId?: string;
  skill?: Skill;
  /** LR 1–7; Speaking 1–5; Writing 1–3 */
  part?: number;
  type?: QuestionType;
  difficulty?: Difficulty;
  status?: QuestionStatus;
  content?: string;
  explanation?: string | null;
  /** Bắt buộc với Speaking, Writing; bỏ trống với câu trắc nghiệm */
  sampleAnswer?: string | null;
  prepSeconds?: number | null;
  responseSeconds?: number | null;
  groupId?: string | null;
  orderInGroup?: number | null;
  /** Câu trắc nghiệm: đủ số phương án của Part, đúng 1 đáp án đúng. Câu mở: bỏ trống */
  options?: QuestionOptionDto[];
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
};
export type BulkSkipReason =
  'NOT_FOUND' | 'NOT_OWNER' | 'IN_PUBLISHED_EXAM' | 'NOT_EMPTY' | 'PUBLISHED';
export type BulkSkippedItem = {
  id: string;
  /** Mã câu, tên đề hoặc đoạn đầu nội dung; null khi không tìm thấy */
  label: string | null;
  /** NOT_FOUND: không tồn tại hoặc đã xóa · NOT_OWNER: của giáo viên khác · IN_PUBLISHED_EXAM: đang nằm trong đề đã xuất bản · NOT_EMPTY: nhóm còn câu · PUBLISHED: đề đang xuất bản */
  reason: BulkSkipReason;
  message: string;
};
export type BulkDeleteResult = {
  /** Số mục đã xóa */
  deleted: number;
  /** Theo đúng thứ tự id gửi lên */
  skipped: BulkSkippedItem[];
};
export type BulkIdsDto = {
  /** Từ 1 đến 100 id, không trùng nhau */
  ids: string[];
};
export type QuestionGroupSummary = {
  id: string;
  topic: TopicRef;
  author: AuthorRef;
  skill: Skill;
  part: number;
  passage: string | null;
  transcript: string | null;
  audioKey: string | null;
  imageKey: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  audioUrl: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  imageUrl: string | null;
  status: QuestionStatus;
  /** Số câu còn hiệu lực trong nhóm */
  questionCount: number;
  createdAt: string;
  updatedAt: string;
};
export type QuestionGroupDetail = {
  id: string;
  topic: TopicRef;
  author: AuthorRef;
  skill: Skill;
  part: number;
  passage: string | null;
  transcript: string | null;
  audioKey: string | null;
  imageKey: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  audioUrl: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  imageUrl: string | null;
  status: QuestionStatus;
  /** Số câu còn hiệu lực trong nhóm */
  questionCount: number;
  createdAt: string;
  updatedAt: string;
  /** Các câu trong nhóm, theo thứ tự */
  questions: QuestionSummary[];
  /** Khác null: không sửa được đoạn văn, âm thanh, hình ảnh của nhóm; vẫn sửa được lời thoại, chủ đề, trạng thái */
  lock: ContentLock | null;
};
export type CreateQuestionGroupDto = {
  topicId: string;
  skill: Skill;
  /** Nhóm dùng cho Listening 3, 4; Reading 6, 7; Speaking 4 */
  part: number;
  /** Bắt buộc với Reading 6, 7 và Speaking 4 */
  passage?: string | null;
  /** Bắt buộc với Listening 3, 4. Chỉ hiện ở màn xem lại */
  transcript?: string | null;
  status?: QuestionStatus;
};
export type UpdateQuestionGroupDto = {
  topicId?: string;
  /** Bắt buộc với Reading 6, 7 và Speaking 4 */
  passage?: string | null;
  /** Bắt buộc với Listening 3, 4. Chỉ hiện ở màn xem lại */
  transcript?: string | null;
  status?: QuestionStatus;
  /** updatedAt lần đọc gần nhất */
  updatedAt: string;
};
export type GroupBulkDeleteResult = {
  /** Số mục đã xóa */
  deleted: number;
  /** Theo đúng thứ tự id gửi lên */
  skipped: BulkSkippedItem[];
  /** Số câu bị xóa theo nhóm (khi withQuestions = true) */
  deletedQuestions: number;
};
export type BulkDeleteGroupsDto = {
  /** Từ 1 đến 100 id, không trùng nhau */
  ids: string[];
  /** true: xóa luôn các câu trong nhóm; false: bỏ qua nhóm còn câu (NOT_EMPTY) */
  withQuestions?: boolean;
};
export type ImportPartCount = {
  skill: Skill;
  part: number;
  name: string;
  groupCount: number;
  questionCount: number;
};
export type ImportIssue = {
  /** file: cấu trúc tệp; groups, questions: sheet trong Excel; media: thư mục media/ */
  sheet: 'file' | 'groups' | 'questions' | 'media';
  /** Số dòng trong Excel (dòng 1 là tiêu đề) */
  row: number | null;
  column: string | null;
  message: string;
};
export type ImportQuestionRow = {
  row: number;
  code: string;
  skill: Skill;
  part: number;
  difficulty: Difficulty;
  topic: string;
  groupCode: string | null;
  orderInGroup: number | null;
  /** Nội dung câu, cắt ngắn 120 ký tự */
  content: string;
  audioFile: string | null;
  imageFile: string | null;
};
export type ImportPreview = {
  /** Dùng cho /{token}/confirm và /{token}/errors */
  token: string;
  fileName: string;
  /** Sau thời điểm này phải tải lại */
  expiresAt: string;
  /** false khi còn lỗi: phải sửa tệp rồi tải lên lại */
  canConfirm: boolean;
  /** Số nhóm hợp lệ */
  groupCount: number;
  /** Số câu hợp lệ */
  questionCount: number;
  /** Số tệp audio/ảnh được dùng */
  mediaCount: number;
  errorCount: number;
  warningCount: number;
  parts: ImportPartCount[];
  /** Tối đa 500 lỗi đầu tiên; đầy đủ trong GET /{token}/errors */
  errors: ImportIssue[];
  /** Tối đa 500 cảnh báo đầu tiên */
  warnings: ImportIssue[];
  /** Các câu hợp lệ, theo thứ tự dòng */
  questions: ImportQuestionRow[];
};
export type ImportResult = {
  groupCount: number;
  questionCount: number;
  /** Số tệp audio/ảnh đã lưu vào kho */
  mediaCount: number;
  status: QuestionStatus;
};
export type ImportStatus = 'DRAFT' | 'ACTIVE';
export type ConfirmImportDto = {
  /** Trạng thái của mọi nhóm, câu được nhập. ACTIVE: dùng ngay để soạn đề xuất bản */
  status?: ImportStatus;
};
export type SubjectRef = {
  id: string;
  code: string;
  name: string;
};
export type ExamKind = 'STANDARD' | 'AI_PRACTICE';
export type ScoringScale = 'TOEIC_990' | 'TOEIC_SW' | 'PERCENT';
export type ExamStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED';
export type ExamSummary = {
  id: string;
  subject: SubjectRef;
  kind: ExamKind;
  title: string;
  description: string | null;
  scoringScale: ScoringScale;
  durationMinutes: number;
  /** null: không giới hạn */
  maxAttempts: number | null;
  allowPartPractice: boolean;
  /** Đảo thứ tự câu trong từng Part theo từng lượt làm bài */
  shuffleQuestions: boolean;
  status: ExamStatus;
  publishedAt: string | null;
  sectionCount: number;
  questionCount: number;
  createdAt: string;
  /** Gửi lại nguyên giá trị này khi PATCH để kiểm tra xung đột (khóa lạc quan) */
  updatedAt: string;
};
export type ExamQuestionItem = {
  /** Id của câu trong đề (dùng khi gỡ câu khỏi đề) */
  id: string;
  orderIndex: number;
  /** Câu trong ngân hàng; các câu cùng groupId nằm liền nhau (một khối) */
  question: QuestionSummary;
};
export type ExamSectionItem = {
  id: string;
  skill: Skill;
  part: number;
  name: string;
  questionCount: number;
  questions: ExamQuestionItem[];
};
export type ExamDetail = {
  id: string;
  subject: SubjectRef;
  kind: ExamKind;
  title: string;
  description: string | null;
  scoringScale: ScoringScale;
  durationMinutes: number;
  /** null: không giới hạn */
  maxAttempts: number | null;
  allowPartPractice: boolean;
  /** Đảo thứ tự câu trong từng Part theo từng lượt làm bài */
  shuffleQuestions: boolean;
  status: ExamStatus;
  publishedAt: string | null;
  sectionCount: number;
  questionCount: number;
  createdAt: string;
  /** Gửi lại nguyên giá trị này khi PATCH để kiểm tra xung đột (khóa lạc quan) */
  updatedAt: string;
  /** Theo thứ tự Part chuẩn của TOEIC */
  sections: ExamSectionItem[];
};
export type CreateExamDto = {
  /** Chương trình thi, lấy từ GET /subjects */
  subjectId: string;
  title: string;
  description?: string | null;
  /** TOEIC_990: đề Listening + Reading đủ 7 Part · TOEIC_SW: đề Speaking và/hoặc Writing · PERCENT: luyện theo Part */
  scoringScale: ScoringScale;
  durationMinutes: number;
  /** Bỏ trống hoặc null: không giới hạn số lần làm */
  maxAttempts?: number | null;
  /** Cho phép học viên làm riêng từng Part */
  allowPartPractice?: boolean;
  /** Đảo thứ tự câu trong từng Part theo từng lượt làm bài (nhóm câu đi cùng nhau, Part giữ thứ tự). Đề đang xuất bản thì không đổi được */
  shuffleQuestions?: boolean;
};
export type UpdateExamDto = {
  title?: string;
  description?: string | null;
  /** TOEIC_990: đề Listening + Reading đủ 7 Part · TOEIC_SW: đề Speaking và/hoặc Writing · PERCENT: luyện theo Part */
  scoringScale?: ScoringScale;
  durationMinutes?: number;
  /** Bỏ trống hoặc null: không giới hạn số lần làm */
  maxAttempts?: number | null;
  /** Cho phép học viên làm riêng từng Part */
  allowPartPractice?: boolean;
  /** Đảo thứ tự câu trong từng Part theo từng lượt làm bài (nhóm câu đi cùng nhau, Part giữ thứ tự). Đề đang xuất bản thì không đổi được */
  shuffleQuestions?: boolean;
  /** updatedAt lần đọc gần nhất */
  updatedAt: string;
};
export type AddExamSectionDto = {
  skill: Skill;
  /** LR 1–7; Speaking 1–5; Writing 1–3 */
  part: number;
};
export type AddExamQuestionsDto = {
  /** Câu đơn (Part không có nhóm), thêm theo đúng thứ tự gửi lên */
  questionIds?: string[];
  /** Nhóm câu (L3, L4, R6, R7, S4): thêm toàn bộ câu của nhóm theo thứ tự trong nhóm */
  groupIds?: string[];
};
export type AutoFillUnit = 'QUESTION' | 'GROUP';
export type DifficultyCount = {
  easy: number;
  medium: number;
  hard: number;
};
export type TopicCount = {
  topicId: string;
  name: string;
  count: number;
};
export type SizeCount = {
  /** Số câu mỗi nhóm */
  size: number;
  /** Số nhóm */
  count: number;
};
export type AutoFillCoveragePart = {
  skill: Skill;
  part: number;
  name: string;
  unit: AutoFillUnit;
  /** Reading Part 7 đề TOEIC: rút đúng 54 câu theo cấu trúc ETS (4×2, 3×3, 3×4, 5×5 câu); chủ đề tính theo nhóm */
  reading7Profile: boolean;
  /** Số lượng chuẩn của đề TOEIC (theo đơn vị); null với đề PERCENT */
  required: number | null;
  /** Số câu chuẩn; null với đề PERCENT */
  requiredQuestions: number | null;
  /** Số câu hoặc nhóm rút được (ACTIVE, đúng định dạng) */
  available: number;
  /** Trong đó chưa dùng ở đề khác */
  unused: number;
  difficulty: DifficultyCount;
  /** Mọi chủ đề của Part (kể cả chủ đề chưa có câu) */
  topics: TopicCount[];
  /** Part nhóm: số nhóm theo số câu mỗi nhóm */
  sizes: SizeCount[];
  /** Số nhóm có biểu đồ (Listening 3, 4) */
  graphics: number;
  /** Số câu trong đề này hiện có ở Part (0: Part trống) */
  current: number;
};
export type AutoFillCoverage = {
  scoringScale: ScoringScale;
  parts: AutoFillCoveragePart[];
};
export type AutoFillScope = 'EMPTY_PARTS' | 'ALL';
export type AutoFillPreviewItem = {
  questionId: string | null;
  groupId: string | null;
  /** Đoạn đầu nội dung câu hoặc đoạn văn */
  label: string;
  difficulty: Difficulty;
  topicName: string;
  /** Số đề khác đang dùng */
  usedCount: number;
  /** Số câu (câu đơn là 1) */
  questionCount: number;
  hasGraphic: boolean;
};
export type AutoFillPreviewPart = {
  skill: Skill;
  part: number;
  name: string;
  unit: AutoFillUnit;
  /** Reading Part 7 đề TOEIC: rút đúng 54 câu theo cấu trúc ETS (4×2, 3×3, 3×4, 5×5 câu); chủ đề tính theo nhóm */
  reading7Profile: boolean;
  /** Part đã có câu và phạm vi "chỉ Part trống": giữ nguyên, không rút */
  kept: boolean;
  /** Số lượng cần (Reading Part 7 đề TOEIC: số câu) */
  required: number;
  selected: number;
  shortage: number;
  /** Số câu đã chọn */
  questionCount: number;
  /** Các ràng buộc đã nới */
  relaxed: string[];
  difficulty: DifficultyCount;
  topics: TopicCount[];
  items: AutoFillPreviewItem[];
};
export type AutoFillPreview = {
  /** Gửi lại cùng seed và ma trận để ra cùng kết quả */
  seed: string;
  scope: AutoFillScope;
  /** Tổng số câu sẽ có trong đề sau khi áp dụng */
  totalQuestions: number;
  parts: AutoFillPreviewPart[];
};
export type DifficultyRatioDto = {
  easy: number;
  medium: number;
  hard: number;
};
export type TopicMinDto = {
  topicId: string;
  /** Số tối thiểu: câu với Part câu đơn, nhóm với Part nhóm */
  min: number;
};
export type AutoFillPartDto = {
  skill: Skill;
  part: number;
  /** Chỉ đề PERCENT: số câu (Part câu đơn) hoặc số nhóm (Part nhóm). Đề TOEIC theo chuẩn */
  count?: number;
  /** Bỏ trống: 30/50/20 */
  difficulty?: DifficultyRatioDto;
  topics?: TopicMinDto[];
};
export type AutoFillPreviewDto = {
  scope: AutoFillScope;
  /** Bỏ trống: server tự tạo; gửi lại để ra cùng kết quả */
  seed?: string;
  /** Ưu tiên câu chưa dùng ở đề khác */
  preferUnused: boolean;
  /** Đề TOEIC: cấu hình riêng từng Part (Part không gửi dùng mặc định). Đề PERCENT: các Part cần rút */
  parts: AutoFillPartDto[];
};
export type AutoFillApplyPartDto = {
  skill: Skill;
  part: number;
  questionIds?: string[];
  groupIds?: string[];
};
export type AutoFillApplyDto = {
  scope: AutoFillScope;
  /** updatedAt của đề lúc xem trước */
  updatedAt: string;
  /** Kết quả của bản xem trước, đúng thứ tự câu trong từng Part */
  parts: AutoFillApplyPartDto[];
};
export type ExamPartCheck = {
  skill: Skill;
  part: number;
  name: string;
  /** Số câu chuẩn TOEIC; null với đề luyện tập (PERCENT) */
  expected: number | null;
  actual: number;
};
export type ExamIssueLevel = 'ERROR' | 'WARNING';
export type ExamIssueCode =
  | 'NO_SECTIONS'
  | 'MISSING_PART'
  | 'EMPTY_SECTION'
  | 'WRONG_QUESTION_COUNT'
  | 'QUESTION_REMOVED'
  | 'QUESTION_NOT_ACTIVE'
  | 'GROUP_NOT_ACTIVE'
  | 'GROUP_SIZE'
  | 'GROUP_INCOMPLETE'
  | 'MISSING_MEDIA'
  | 'DURATION';
export type ExamIssue = {
  level: ExamIssueLevel;
  code: ExamIssueCode;
  message: string;
  sectionId: string | null;
  /** Câu trong ngân hàng, để FE mở thẳng câu cần sửa */
  questionId: string | null;
};
export type ExamValidation = {
  /** true khi không còn lỗi mức ERROR */
  publishable: boolean;
  totalQuestions: number;
  parts: ExamPartCheck[];
  issues: ExamIssue[];
};
export type PaperGroup = {
  id: string;
  /** Đoạn văn, bảng thông tin */
  passage: string | null;
  audioKey: string | null;
  imageKey: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  audioUrl: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  imageUrl: string | null;
};
export type PaperOption = {
  id: string;
  label: string;
  content: string;
};
export type PaperQuestion = {
  /** Số câu liên tục trong cả đề: 1, 2, 3… */
  number: number;
  examQuestionId: string;
  type: QuestionType;
  content: string;
  audioKey: string | null;
  imageKey: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  audioUrl: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  imageUrl: string | null;
  prepSeconds: number | null;
  responseSeconds: number | null;
  /** Không có isCorrect; rỗng với câu trả lời mở */
  options: PaperOption[];
};
export type PaperBlock = {
  group: PaperGroup | null;
  questions: PaperQuestion[];
};
export type PaperSection = {
  id: string;
  skill: Skill;
  part: number;
  name: string;
  blocks: PaperBlock[];
};
export type ExamPaper = {
  id: string;
  title: string;
  scoringScale: ScoringScale;
  durationMinutes: number;
  totalQuestions: number;
  sections: PaperSection[];
};
export type AttemptMode = 'FULL' | 'PART';
export type MyInProgressRef = {
  id: string;
  mode: AttemptMode;
  sectionId: string | null;
  /** Số giây còn lại do server tính từ expiresAt; null khi không đếm giờ (luyện theo Part) */
  remainingSeconds: number | null;
};
export type ExamCatalogItem = {
  id: string;
  title: string;
  description: string | null;
  kind: ExamKind;
  scoringScale: ScoringScale;
  /** Thời gian làm cả đề (phút) */
  durationMinutes: number;
  /** null: không giới hạn */
  maxAttempts: number | null;
  allowPartPractice: boolean;
  /** Mỗi lượt làm bài có thứ tự câu riêng */
  shuffleQuestions: boolean;
  publishedAt: string | null;
  /** Theo thứ tự trong đề */
  skills: Skill[];
  sectionCount: number;
  questionCount: number;
  /** Số lượt làm cả đề đã dùng (không tính lượt đã hủy và lượt luyện theo Part) */
  attemptsUsed: number;
  /** null: không giới hạn */
  attemptsLeft: number | null;
  inProgress: MyInProgressRef | null;
};
export type ExamCatalogSection = {
  /** Gửi khi bắt đầu luyện riêng Part này */
  id: string;
  skill: Skill;
  part: number;
  name: string;
  questionCount: number;
};
export type ExamCatalogDetail = {
  id: string;
  title: string;
  description: string | null;
  kind: ExamKind;
  scoringScale: ScoringScale;
  /** Thời gian làm cả đề (phút) */
  durationMinutes: number;
  /** null: không giới hạn */
  maxAttempts: number | null;
  allowPartPractice: boolean;
  /** Mỗi lượt làm bài có thứ tự câu riêng */
  shuffleQuestions: boolean;
  publishedAt: string | null;
  /** Theo thứ tự trong đề */
  skills: Skill[];
  sectionCount: number;
  questionCount: number;
  /** Số lượt làm cả đề đã dùng (không tính lượt đã hủy và lượt luyện theo Part) */
  attemptsUsed: number;
  /** null: không giới hạn */
  attemptsLeft: number | null;
  inProgress: MyInProgressRef | null;
  sections: ExamCatalogSection[];
};
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED' | 'CANCELLED';
export type AttemptExamRef = {
  id: string;
  /** AI_PRACTICE: bộ luyện tập AI của học viên (không có trang đề trong danh sách đề) */
  kind: ExamKind;
  title: string;
  scoringScale: ScoringScale;
  durationMinutes: number;
};
export type AttemptSectionRef = {
  id: string;
  skill: Skill;
  part: number;
  name: string;
};
export type SkillScoreItem = {
  skill: Skill;
  correct: number;
  wrong: number;
  /** Câu trắc nghiệm bỏ trống */
  skipped: number;
  /** Số câu trắc nghiệm của kỹ năng */
  total: number;
  /** Số câu Speaking/Writing (chấm bằng AI) */
  openCount: number;
  /** Tổng điểm tối đa các câu Speaking/Writing */
  openMax: number;
  /** Tổng điểm các câu Speaking/Writing (bỏ trống 0); null khi còn câu chờ chấm */
  openRaw: number | null;
  /** Số câu Speaking/Writing chưa có điểm (chờ AI chấm hoặc chấm lỗi) */
  openPending: number;
  /** TOEIC LR: 5–495 · TOEIC SW: 0–200 · %: 0–100 · null khi kỹ năng còn câu chờ AI chấm */
  scaled: number | null;
};
export type GradingProgress = {
  /** Số câu cần AI chấm (câu bỏ trống không tính) */
  total: number;
  done: number;
  /** Đang chờ chấm (kể cả chờ lượt AI ngày mới) */
  pending: number;
  /** Chấm lỗi, học viên có thể bấm "Chấm lại" */
  failed: number;
  /** AI tạm hết lượt hôm nay: các câu còn lại chấm tiếp lúc này */
  waitingUntil: string | null;
};
export type AttemptResult = {
  attemptId: string;
  /** GRADED: đã có điểm · SUBMITTED: còn câu Speaking/Writing chờ AI chấm */
  status: AttemptStatus;
  submittedAt: string;
  /** TOEIC_990: làm cả đề TOEIC LR · TOEIC_SW: làm cả đề Speaking/Writing (0–200 mỗi kỹ năng) · PERCENT: đề luyện tập và mọi lượt luyện theo Part */
  scoring: 'TOEIC_990' | 'TOEIC_SW' | 'PERCENT';
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  /** Số câu trắc nghiệm đúng */
  rawScore: number;
  /** Điểm theo thang (TOEIC 10–990, TOEIC SW 0–400 hoặc %); null khi còn câu chờ AI chấm */
  scaledScore: number | null;
  /** Số câu Speaking/Writing chưa có điểm */
  pendingOpenCount: number;
  skillScores: SkillScoreItem[];
  /** Tiến độ AI chấm Speaking/Writing; null với đề chỉ có trắc nghiệm và ở lịch sử */
  grading: GradingProgress | null;
};
export type AttemptAnswerItem = {
  examQuestionId: string;
  selectedOptionId: string | null;
  textAnswer: string | null;
  isFlagged: boolean;
  answeredAt: string;
  /** Câu Speaking đã có bài nói tải lên */
  hasRecording: boolean;
};
export type AttemptAudioPlayItem = {
  /** examQuestionId (audio của câu) hoặc id nhóm câu (audio dùng chung) */
  audioId: string;
  /** Giây xa nhất đã nghe */
  positionSeconds: number;
  /** Đã nghe hết */
  finished: boolean;
};
export type AttemptDetail = {
  id: string;
  mode: AttemptMode;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  /** Số giây còn lại do server tính từ expiresAt; null khi không đếm giờ (luyện theo Part) */
  remainingSeconds: number | null;
  /** Giờ server, để FE bù lệch đồng hồ */
  serverTime: string;
  exam: AttemptExamRef;
  /** Part đang luyện (mode PART) */
  section: AttemptSectionRef | null;
  /** Có khi bài đã nộp */
  result: AttemptResult | null;
  /** true: trả lại bài đang làm dở thay vì tạo lượt mới */
  resumed: boolean;
  /** Không có isCorrect, sampleAnswer, explanation, transcript. Luyện theo Part chỉ có Part đó */
  paper: ExamPaper;
  answers: AttemptAnswerItem[];
  /** true: đề full test, mỗi audio Listening chỉ nghe 1 lần, không dừng, không tua */
  singlePlayAudio: boolean;
  /** Các audio đã bắt đầu nghe; rỗng khi singlePlayAudio = false hoặc bài đã nộp */
  audioPlays: AttemptAudioPlayItem[];
};
export type StartAttemptDto = {
  /** FULL: làm cả đề, đếm giờ · PART: luyện riêng một Part, không đếm giờ */
  mode: AttemptMode;
  /** Bắt buộc khi mode = PART */
  sectionId?: string;
};
export type InProgressAttempt = {
  id: string;
  mode: AttemptMode;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  /** Số giây còn lại do server tính từ expiresAt; null khi không đếm giờ (luyện theo Part) */
  remainingSeconds: number | null;
  /** Giờ server, để FE bù lệch đồng hồ */
  serverTime: string;
  exam: AttemptExamRef;
  /** Part đang luyện (mode PART) */
  section: AttemptSectionRef | null;
  /** Số câu đã chọn đáp án hoặc đã viết */
  answeredCount: number;
  totalQuestions: number;
};
export type AttemptHistoryItem = {
  id: string;
  mode: AttemptMode;
  startedAt: string;
  submittedAt: string;
  /** Thời gian làm bài (giây), từ lúc bắt đầu đến khi nộp */
  durationSeconds: number;
  /** true: hệ thống tự nộp khi hết giờ */
  autoSubmitted: boolean;
  exam: AttemptExamRef;
  /** Part đã luyện (mode PART) */
  section: AttemptSectionRef | null;
  result: AttemptResult;
};
export type ReviewCounts = {
  correct: number;
  wrong: number;
  skipped: number;
  /** Câu Speaking/Writing chờ AI chấm */
  pending: number;
  /** Câu Speaking/Writing đã có điểm AI */
  scored: number;
  /** Câu Speaking/Writing chấm lỗi */
  failed: number;
};
export type ReviewGroup = {
  id: string;
  /** Đoạn văn, bảng thông tin */
  passage: string | null;
  audioKey: string | null;
  imageKey: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  audioUrl: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  imageUrl: string | null;
  /** Lời thoại Listening (chỉ hiện ở màn xem lại) */
  transcript: string | null;
};
export type ReviewOption = {
  id: string;
  label: string;
  content: string;
  isCorrect: boolean;
};
export type ReviewOutcome = 'CORRECT' | 'WRONG' | 'SKIPPED' | 'PENDING' | 'SCORED' | 'FAILED';
export type Grader = 'AI' | 'TEACHER';
export type AssessmentStatus = 'PENDING' | 'DONE' | 'FAILED';
export type AssessmentCriterion = {
  /** Writing: grammar · vocabulary · coherence · task; Speaking: pronunciation · intonation · fluency · grammar · vocabulary · task */
  key: string;
  label: string;
  score: number;
};
export type AssessmentSubScore = {
  /** pronunciation · intonation */
  key: string;
  label: string;
  score: number;
  max: number;
};
export type AssessmentCorrection = {
  original: string;
  corrected: string;
  explanation: string;
};
export type QuestionAssessment = {
  id: string;
  /** AI: điểm ước lượng do AI chấm · TEACHER: giáo viên đã chấm lại (điểm chính thức) */
  grader: Grader;
  /** Tên giáo viên chấm (grader = TEACHER) */
  reviewerName: string | null;
  status: AssessmentStatus;
  /** Điểm câu theo thang của dạng câu */
  score: number | null;
  /** Writing P1: 3 · P2: 4 · P3: 5; Speaking P1: 6 · P2–P4: 3 · P5: 5 */
  maxScore: number;
  /** Rỗng khi chưa chấm xong */
  criteria: AssessmentCriterion[];
  /** Nhận xét tiếng Việt */
  feedback: string | null;
  /** Speaking Part 1: phát âm + ngữ điệu; câu khác rỗng */
  subScores: AssessmentSubScore[];
  /** Speaking: lời nói AI nhận dạng được */
  transcript: string | null;
  /** Writing; Speaking rỗng */
  corrections: AssessmentCorrection[];
  /** Writing: bài viết lại tốt hơn; Speaking: câu trả lời gợi ý */
  improvedAnswer: string | null;
  /** Lý do chấm lỗi (FAILED), không chứa nội dung bài làm */
  errorMessage: string | null;
  /** AI tạm hết lượt hôm nay: dự kiến chấm tiếp lúc này */
  nextRunAt: string | null;
  /** Số lần học viên còn được bấm "Chấm lại" */
  regradesLeft: number;
  gradedAt: string | null;
  /** Khóa lạc quan khi giáo viên sửa lại bản chấm của mình */
  updatedAt: string;
};
export type AssessmentReviewRequest = {
  requestedAt: string;
  note: string;
};
export type ReviewQuestion = {
  /** Số câu liên tục trong cả đề: 1, 2, 3… */
  number: number;
  examQuestionId: string;
  type: QuestionType;
  content: string;
  audioKey: string | null;
  imageKey: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  audioUrl: string | null;
  /** URL có chữ ký để phát trong <audio>/<img>, còn hạn ít nhất 4 giờ; null khi chưa có tệp */
  imageUrl: string | null;
  prepSeconds: number | null;
  responseSeconds: number | null;
  /** Có isCorrect; rỗng với câu trả lời mở */
  options: ReviewOption[];
  outcome: ReviewOutcome;
  /** Phương án đã chọn */
  selectedOptionId: string | null;
  /** Bài viết (Writing) */
  textAnswer: string | null;
  /** URL ký để nghe lại bài nói (Speaking); null khi chưa ghi âm hoặc bài nói đã tự xóa (recordingDeletedAt) */
  recordingUrl: string | null;
  /** Speaking: thời điểm bài nói bị xóa vì quá hạn lưu (mặc định 30 ngày sau khi nộp); điểm, transcript vẫn giữ */
  recordingDeletedAt: string | null;
  isFlagged: boolean;
  /** Giải thích đáp án (trắc nghiệm) hoặc gợi ý cách làm (câu trả lời mở) */
  explanation: string | null;
  /** Câu trả lời mẫu (Speaking/Writing) */
  sampleAnswer: string | null;
  /** Kết quả chấm câu Speaking/Writing (bản giáo viên nếu đã chấm lại, không thì bản AI); null với câu trắc nghiệm, câu bỏ trống */
  assessment: QuestionAssessment | null;
  /** Bản AI chấm để đối chiếu khi giáo viên đã chấm lại (assessment là bản giáo viên) */
  aiAssessment: QuestionAssessment | null;
  /** Học viên đã yêu cầu giáo viên chấm lại câu này */
  reviewRequest: AssessmentReviewRequest | null;
};
export type ReviewBlock = {
  group: ReviewGroup | null;
  questions: ReviewQuestion[];
};
export type ReviewSection = {
  id: string;
  skill: Skill;
  part: number;
  name: string;
  counts: ReviewCounts;
  blocks: ReviewBlock[];
};
export type AttemptReview = {
  id: string;
  mode: AttemptMode;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  /** Số giây còn lại do server tính từ expiresAt; null khi không đếm giờ (luyện theo Part) */
  remainingSeconds: number | null;
  /** Giờ server, để FE bù lệch đồng hồ */
  serverTime: string;
  exam: AttemptExamRef;
  /** Part đang luyện (mode PART) */
  section: AttemptSectionRef | null;
  result: AttemptResult;
  totalQuestions: number;
  /** Luyện theo Part chỉ có Part đó */
  sections: ReviewSection[];
};
export type SaveAnswerResult = {
  answer: AttemptAnswerItem;
  /** false: server đã có bản trả lời mới hơn (answeredAt lớn hơn) nên giữ bản đó */
  applied: boolean;
  /** Số giây còn lại do server tính từ expiresAt; null khi không đếm giờ (luyện theo Part) */
  remainingSeconds: number | null;
};
export type SaveAnswerDto = {
  selectedOptionId?: string | null;
  /** Câu Writing */
  textAnswer?: string | null;
  /** Đánh dấu để xem lại */
  isFlagged?: boolean;
  /** Lúc học viên trả lời (mặc định: lúc server nhận); bản mới hơn được giữ */
  answeredAt?: string;
};
export type SaveRecordingResult = {
  examQuestionId: string;
  /** Độ dài bài nói sau khi chuẩn hóa (giây) */
  seconds: number;
  /** Số giây còn lại; null khi không đếm giờ */
  remainingSeconds: number | null;
};
export type SaveAudioPlayDto = {
  /** Đã nghe tới giây thứ mấy; nhỏ hơn vị trí đã lưu thì giữ vị trí đã lưu */
  positionSeconds: number;
  /** true: đã nghe hết (không đổi lại thành false được) */
  finished: boolean;
};
export type SyncAnswersResult = {
  /** Số câu trả lời đã ghi */
  applied: number;
  /** Bỏ qua: server có bản mới hơn, hoặc trả lời sau khi đã hết giờ */
  ignored: number;
  /** Số giây còn lại do server tính từ expiresAt; null khi không đếm giờ (luyện theo Part) */
  remainingSeconds: number | null;
};
export type SyncAnswerItemDto = {
  selectedOptionId?: string | null;
  /** Câu Writing */
  textAnswer?: string | null;
  /** Đánh dấu để xem lại */
  isFlagged?: boolean;
  examQuestionId: string;
  /** Bắt buộc khi đồng bộ lô */
  answeredAt: string;
};
export type SyncAnswersDto = {
  answers: SyncAnswerItemDto[];
};
export type RequestReviewDto = {
  note: string;
};
export type ReviewReason = 'AI_FAILED' | 'STUDENT_REQUEST';
export type TeacherReviewItem = {
  /** Id câu trả lời (attempt_answers) */
  answerId: string;
  examTitle: string;
  /** Đề do chính giáo viên đang xem soạn */
  isMyExam: boolean;
  skill: Skill;
  part: number;
  /** Số thứ tự câu trong Part (theo đề gốc) */
  questionNumber: number;
  /** Mã ẩn danh của học viên (không lộ tên, email) */
  studentCode: string;
  submittedAt: string;
  /** AI_FAILED: AI chấm lỗi · STUDENT_REQUEST: học viên yêu cầu chấm lại */
  reasons: ReviewReason[];
  /** Lý do học viên ghi khi yêu cầu */
  requestNote: string | null;
  aiStatus: AssessmentStatus | null;
  aiScore: number | null;
  maxScore: number;
  /** Điểm giáo viên (đã chấm lại) */
  teacherScore: number | null;
  reviewerName: string | null;
  reviewedAt: string | null;
  /** Bản giáo viên chấm đối chiếu (chưa thấy điểm AI khi chấm) */
  blindReview: boolean;
};
export type CalibrationSample = {
  /** null: không còn câu nào AI đã chấm mà giáo viên chưa chấm */
  answerId: string | null;
  /** Số câu còn có thể chấm đối chiếu */
  remaining: number;
};
export type AgreementRow = {
  /** null: toàn bộ */
  skill: Skill | null;
  /** null: cả kỹ năng */
  part: number | null;
  /** Số câu có cả điểm AI và điểm giáo viên */
  count: number;
  /** Độ lệch tuyệt đối trung bình |AI − GV| (điểm) */
  mae: number;
  /** Như mae nhưng quy về % thang của câu */
  maePercent: number;
  /** Độ lệch có dấu trung bình (AI − GV, % thang): dương là AI chấm cao hơn */
  biasPercent: number;
  /** % câu AI cho đúng bằng điểm giáo viên */
  exactRate: number;
  /** % câu lệch không quá 1 điểm */
  withinOneRate: number;
  /** Điểm AI trung bình (% thang) */
  aiMeanPercent: number;
  /** Điểm giáo viên trung bình (% thang) */
  teacherMeanPercent: number;
};
export type AgreementPair = {
  answerId: string;
  examTitle: string;
  skill: Skill;
  part: number;
  questionNumber: number;
  aiScore: number;
  teacherScore: number;
  maxScore: number;
  /** AI − GV (điểm) */
  diff: number;
  blindReview: boolean;
  reviewerName: string | null;
  reviewedAt: string | null;
};
export type AgreementStats = {
  /** Toàn bộ mẫu */
  overall: AgreementRow;
  /** Theo kỹ năng (part = null) */
  bySkill: AgreementRow[];
  /** Theo kỹ năng và Part */
  byPart: AgreementRow[];
  /** Mọi cặp điểm, lệch nhiều nhất trước (xem lại prompt, xuất CSV cho báo cáo) */
  pairs: AgreementPair[];
};
export type ReviewQuestionContent = {
  type: QuestionType;
  content: string;
  /** Ảnh của câu (Writing P1, Speaking P2) */
  imageUrl: string | null;
  /** Đoạn văn, bảng thông tin của nhóm */
  passage: string | null;
  /** Ảnh của nhóm (Speaking P4) */
  groupImageUrl: string | null;
  sampleAnswer: string | null;
  responseSeconds: number | null;
};
export type ReviewStudentAnswer = {
  /** Bài viết (Writing) */
  textAnswer: string | null;
  /** URL ký để nghe bài nói; null khi đã tự xóa sau thời hạn lưu */
  recordingUrl: string | null;
  recordingDeletedAt: string | null;
};
export type ReviewCriterionOption = {
  key: string;
  label: string;
};
export type ReviewSubScoreOption = {
  key: string;
  label: string;
  max: number;
};
export type TeacherReviewDetail = {
  /** Id câu trả lời (attempt_answers) */
  answerId: string;
  examTitle: string;
  /** Đề do chính giáo viên đang xem soạn */
  isMyExam: boolean;
  skill: Skill;
  part: number;
  /** Số thứ tự câu trong Part (theo đề gốc) */
  questionNumber: number;
  /** Mã ẩn danh của học viên (không lộ tên, email) */
  studentCode: string;
  submittedAt: string;
  /** AI_FAILED: AI chấm lỗi · STUDENT_REQUEST: học viên yêu cầu chấm lại */
  reasons: ReviewReason[];
  /** Lý do học viên ghi khi yêu cầu */
  requestNote: string | null;
  aiStatus: AssessmentStatus | null;
  aiScore: number | null;
  maxScore: number;
  /** Điểm giáo viên (đã chấm lại) */
  teacherScore: number | null;
  reviewerName: string | null;
  reviewedAt: string | null;
  /** Bản giáo viên chấm đối chiếu (chưa thấy điểm AI khi chấm) */
  blindReview: boolean;
  question: ReviewQuestionContent;
  answer: ReviewStudentAnswer;
  reviewRequest: AssessmentReviewRequest | null;
  /** Bản AI chấm */
  aiAssessment: QuestionAssessment | null;
  /** Bản giáo viên đã chấm (sửa lại thì gửi kèm updatedAt của bản này) */
  teacherAssessment: QuestionAssessment | null;
  /** Đang chấm đối chiếu: bản AI bị ẩn (aiAssessment, aiScore, aiStatus null) tới khi giáo viên lưu */
  blind: boolean;
  /** Tiêu chí 0–5 của kỹ năng */
  criteriaOptions: ReviewCriterionOption[];
  /** Speaking Part 1: chấm 2 điểm con thay cho điểm câu; câu khác rỗng */
  subScoreOptions: ReviewSubScoreOption[];
};
export type ReadAloudSubScoresDto = {
  pronunciation: number;
  intonation: number;
};
export type GradeAnswerDto = {
  /** Điểm câu theo thang của dạng câu; Speaking Part 1 gửi subScores thay cho trường này */
  score?: number;
  subScores?: ReadAloudSubScoresDto;
  /** Điểm tiêu chí 0–5 (không bắt buộc), khóa theo criteriaOptions của câu */
  criteria?: {
    [key: string]: number;
  };
  /** Nhận xét cho học viên */
  feedback: string;
  /** Chấm đối chiếu (chưa xem điểm AI); chỉ có tác dụng khi chấm lần đầu, sửa lại thì bỏ cờ này */
  blind?: boolean;
  /** Bắt buộc khi sửa bản đã chấm: updatedAt của teacherAssessment lần đọc gần nhất */
  updatedAt?: string;
};
export type ScoreTrendPoint = {
  attemptId: string;
  submittedAt: string;
  mode: AttemptMode;
  exam: AttemptExamRef;
  /** Part đã luyện (mode PART) */
  section: AttemptSectionRef | null;
  /** TOEIC_990: làm cả đề TOEIC LR · PERCENT: đề luyện tập, lượt luyện theo Part */
  scoring: 'TOEIC_990' | 'TOEIC_SW' | 'PERCENT';
  /** Điểm theo thang (TOEIC 10–990 hoặc %); null khi còn câu Speaking/Writing chờ AI chấm */
  scaledScore: number | null;
  /** % câu trắc nghiệm đúng, có cả khi bài còn câu chờ chấm; null khi bài không có câu trắc nghiệm */
  choicePercent: number | null;
  correctCount: number;
  /** Số câu trắc nghiệm của bài */
  choiceTotal: number;
  /** Điểm từng kỹ năng (TOEIC LR: 5–495) */
  skillScores: SkillScoreItem[];
};
export type ScoreTrend = {
  range: '30d' | '90d' | '1y' | 'all';
  /** null: toàn bộ */
  from: string | null;
  /** Điểm mục tiêu TOEIC của học viên */
  targetScore: number | null;
  /** Bài đã nộp trong khoảng thời gian, cũ nhất trước (tối đa 200 bài gần nhất) */
  points: ScoreTrendPoint[];
};
export type ProgressOverview = {
  /** Số bài đã nộp (cả đề + luyện Part) */
  submittedCount: number;
  fullCount: number;
  partCount: number;
  /** Tổng lượt câu trắc nghiệm */
  choiceTotal: number;
  choiceCorrect: number;
  /** % đúng trên tổng câu trắc nghiệm (câu bỏ trống tính là sai); null khi chưa làm câu nào */
  accuracy: number | null;
  lastSubmittedAt: string | null;
  /** Điểm TOEIC LR cao nhất (chỉ bài làm cả đề TOEIC LR) */
  bestToeicScore: number | null;
  /** Điểm TOEIC LR của bài gần nhất */
  latestToeicScore: number | null;
};
export type SkillProgress = {
  /** Số lượt câu trắc nghiệm (một câu làm ở 2 bài tính 2) */
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** % đúng trên tổng câu trắc nghiệm (câu bỏ trống tính là sai); null khi chưa làm câu nào */
  accuracy: number | null;
  skill: Skill;
};
export type PartProgress = {
  /** Số lượt câu trắc nghiệm (một câu làm ở 2 bài tính 2) */
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** % đúng trên tổng câu trắc nghiệm (câu bỏ trống tính là sai); null khi chưa làm câu nào */
  accuracy: number | null;
  skill: Skill;
  part: number;
  name: string;
};
export type OpenSkillProgress = {
  /** Số lượt câu Speaking/Writing (bỏ trống vẫn tính) */
  total: number;
  /** Số câu đã có điểm (câu bỏ trống tính 0 điểm) */
  scored: number;
  /** Câu đã trả lời nhưng chưa có điểm (chờ AI chấm hoặc chấm lỗi), chưa tính vào điểm */
  pending: number;
  /** Tổng điểm thô của các câu đã có điểm */
  earned: number;
  /** Tổng điểm tối đa của các câu đã có điểm */
  max: number;
  /** % điểm đạt (earned / max); null khi chưa có câu nào có điểm */
  percent: number | null;
  skill: Skill;
};
export type OpenPartProgress = {
  /** Số lượt câu Speaking/Writing (bỏ trống vẫn tính) */
  total: number;
  /** Số câu đã có điểm (câu bỏ trống tính 0 điểm) */
  scored: number;
  /** Câu đã trả lời nhưng chưa có điểm (chờ AI chấm hoặc chấm lỗi), chưa tính vào điểm */
  pending: number;
  /** Tổng điểm thô của các câu đã có điểm */
  earned: number;
  /** Tổng điểm tối đa của các câu đã có điểm */
  max: number;
  /** % điểm đạt (earned / max); null khi chưa có câu nào có điểm */
  percent: number | null;
  skill: Skill;
  part: number;
  name: string;
  /** Điểm tối đa một câu của dạng câu (Writing P1: 3…) */
  maxScore: number;
  /** Điểm trung bình một câu theo thang của dạng câu; null khi chưa có câu nào có điểm */
  average: number | null;
};
export type TopicProgress = {
  /** Số lượt câu trắc nghiệm (một câu làm ở 2 bài tính 2) */
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** % đúng trên tổng câu trắc nghiệm (câu bỏ trống tính là sai); null khi chưa làm câu nào */
  accuracy: number | null;
  topicId: string;
  name: string;
  skill: Skill;
  /** Part dùng chủ đề này */
  parts: number[];
};
export type ProgressSkills = {
  range: '30d' | '90d' | '1y' | 'all';
  /** null: toàn bộ */
  from: string | null;
  overview: ProgressOverview;
  /** Chỉ kỹ năng đã làm câu trắc nghiệm */
  skills: SkillProgress[];
  /** Theo thứ tự Part trong đề (L1…L4, R5…R7) */
  parts: PartProgress[];
  /** Speaking/Writing theo kỹ năng (chỉ kỹ năng đã làm), Speaking trước Writing */
  openSkills: OpenSkillProgress[];
  /** Speaking/Writing theo Part, thứ tự trong đề */
  openParts: OpenPartProgress[];
  /** Chủ đề cần luyện thêm: đã làm ≥ minTopicQuestions câu và tỉ lệ đúng < weakAccuracy; yếu nhất trước, tối đa 5 */
  weakTopics: TopicProgress[];
  minTopicQuestions: number;
  weakAccuracy: number;
};
export type AbilityWindowInfo = {
  /** Bắt đầu khoảng 90 ngày */
  from: string;
  /** Bắt đầu kỳ gần đây (30 ngày) */
  recentFrom: string;
  to: string;
};
export type AbilityDataStatus = 'ENOUGH' | 'LOW' | 'NONE';
export type AbilityTrendDirection = 'IMPROVING' | 'DECLINING' | 'STABLE' | 'INSUFFICIENT_DATA';
export type AbilityTrend = {
  /** So kỳ 30 ngày gần nhất với 60 ngày trước đó: chênh ≥ 5 điểm % là IMPROVING/DECLINING; một kỳ thiếu mẫu là INSUFFICIENT_DATA */
  direction: AbilityTrendDirection;
  /** Tỉ lệ kỳ gần đây (%) */
  recent: number | null;
  /** Tỉ lệ kỳ trước (%) */
  previous: number | null;
  /** recent − previous (điểm %) */
  delta: number | null;
};
export type AbilitySkill = {
  skill: Skill;
  /** ENOUGH: trắc nghiệm ≥ 20 lượt câu, Speaking/Writing ≥ 3 câu đã có điểm · LOW: có làm nhưng chưa đủ · NONE: chưa làm (không bị coi là yếu) */
  dataStatus: AbilityDataStatus;
  /** Trắc nghiệm: số lượt câu · Speaking/Writing: số câu đã có điểm */
  samples: number;
  /** Trắc nghiệm: % đúng · Speaking/Writing: % điểm so với điểm tối đa */
  rate: number | null;
  /** Speaking/Writing: số câu chờ chấm hoặc chấm lỗi (chưa tính); trắc nghiệm luôn 0 */
  pending: number;
  /** Trắc nghiệm: số lượt câu bỏ trống · Speaking/Writing: số câu bỏ trống (0 điểm, không tính câu chờ chấm) */
  skipped: number;
  /** skipped / samples (%); null khi chưa có mẫu */
  skipRate: number | null;
  /** Bỏ trống nhiều: skipRate ≥ 30% và đủ mẫu (trắc nghiệm ≥ 10 lượt câu, Speaking/Writing ≥ 3 câu). Gợi ý vấn đề làm không hết bài (thời gian, bỏ dở) chứ không hẳn thiếu kiến thức */
  highSkip: boolean;
  trend: AbilityTrend;
};
export type AbilityDifficulty = {
  /** Số lượt câu trắc nghiệm (một câu làm ở 2 bài tính 2) */
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** % đúng trên tổng câu trắc nghiệm (câu bỏ trống tính là sai); null khi chưa làm câu nào */
  accuracy: number | null;
  skill: Skill;
  difficulty: Difficulty;
};
export type AbilityAssessment = 'WEAK' | 'STRONG' | 'OK' | 'INSUFFICIENT_DATA';
export type AbilitySeverity = 'SEVERE' | 'MODERATE';
export type AbilityTopic = {
  /** Số lượt câu trắc nghiệm (một câu làm ở 2 bài tính 2) */
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** % đúng trên tổng câu trắc nghiệm (câu bỏ trống tính là sai); null khi chưa làm câu nào */
  accuracy: number | null;
  topicId: string;
  name: string;
  skill: Skill;
  parts: number[];
  /** WEAK: đủ mẫu và dưới ngưỡng yếu · STRONG: đạt ngưỡng mạnh · OK: giữa hai ngưỡng · INSUFFICIENT_DATA: chưa đủ mẫu để kết luận */
  assessment: AbilityAssessment;
  /** Chỉ khi WEAK: SEVERE hụt ngưỡng yếu hơn 30 điểm % (trắc nghiệm đúng dưới 50%), còn lại MODERATE */
  severity: AbilitySeverity | null;
  trend: AbilityTrend;
};
export type AbilityOpenPart = {
  /** Số lượt câu Speaking/Writing (bỏ trống vẫn tính) */
  total: number;
  /** Số câu đã có điểm (câu bỏ trống tính 0 điểm) */
  scored: number;
  /** Câu đã trả lời nhưng chưa có điểm (chờ AI chấm hoặc chấm lỗi), chưa tính vào điểm */
  pending: number;
  /** Tổng điểm thô của các câu đã có điểm */
  earned: number;
  /** Tổng điểm tối đa của các câu đã có điểm */
  max: number;
  /** % điểm đạt (earned / max); null khi chưa có câu nào có điểm */
  percent: number | null;
  skill: Skill;
  part: number;
  name: string;
  /** Điểm tối đa một câu của dạng câu (Writing P1: 3…) */
  maxScore: number;
  /** Điểm trung bình một câu theo thang của dạng câu; null khi chưa có câu nào có điểm */
  average: number | null;
  /** Số câu bỏ trống (nằm trong scored, tính 0 điểm) */
  blank: number;
  /** WEAK: đủ mẫu và dưới ngưỡng yếu · STRONG: đạt ngưỡng mạnh · OK: giữa hai ngưỡng · INSUFFICIENT_DATA: chưa đủ mẫu để kết luận */
  assessment: AbilityAssessment;
  severity: AbilitySeverity | null;
  trend: AbilityTrend;
};
export type AbilityCriterion = {
  skill: Skill;
  key: string;
  label: string;
  /** Số câu đã chấm có điểm tiêu chí này */
  samples: number;
  /** Điểm trung bình 0–5 */
  average: number | null;
  /** average / 5, quy ra % */
  rate: number | null;
  /** WEAK: đủ mẫu và dưới ngưỡng yếu · STRONG: đạt ngưỡng mạnh · OK: giữa hai ngưỡng · INSUFFICIENT_DATA: chưa đủ mẫu để kết luận */
  assessment: AbilityAssessment;
  severity: AbilitySeverity | null;
  trend: AbilityTrend;
};
export type AbilityItemKind = 'TOPIC' | 'OPEN_PART' | 'CRITERION';
export type AbilityItemView = {
  /** TOPIC: chủ đề trắc nghiệm · OPEN_PART: dạng câu Speaking/Writing · CRITERION: tiêu chí */
  kind: AbilityItemKind;
  skill: Skill;
  /** OPEN_PART: Part; còn lại null */
  part: number | null;
  /** TOPIC: các Part dùng chủ đề */
  parts: number[];
  topicId: string | null;
  /** CRITERION: khóa tiêu chí */
  criterion: string | null;
  name: string;
  /** % đúng hoặc % điểm */
  rate: number;
  /** Ngưỡng yếu của loại mục (%) */
  threshold: number;
  /** threshold − rate (dương là hụt) */
  gap: number;
  /** Số lượt câu hoặc số câu đã có điểm */
  samples: number;
  severity: AbilitySeverity | null;
  trend: AbilityTrend;
};
export type AbilityThresholds = {
  windowDays: number;
  recentDays: number;
  /** Chủ đề: số lượt câu tối thiểu */
  minTopicQuestions: number;
  /** Chủ đề yếu khi đúng dưới mức này (%) */
  weakAccuracy: number;
  /** Chủ đề mạnh khi đúng từ mức này (%) */
  strongAccuracy: number;
  /** Speaking/Writing: số câu tối thiểu */
  minOpenScored: number;
  /** Dạng câu, tiêu chí yếu khi dưới (%) */
  openWeakPercent: number;
  /** Dạng câu, tiêu chí mạnh khi từ (%) */
  openStrongPercent: number;
  /** Hụt ngưỡng yếu hơn mức này là nặng */
  severeGap: number;
  /** Chênh lệch hai kỳ để có xu hướng */
  trendDelta: number;
  /** Đủ dữ liệu: số lượt câu trắc nghiệm (hoặc minOpenScored câu Speaking/Writing) */
  enoughChoiceQuestions: number;
  /** Bỏ trống nhiều khi từ mức này (%) */
  highSkipPercent: number;
  /** Trắc nghiệm: số lượt câu tối thiểu để xét bỏ trống nhiều */
  minSkipChoiceQuestions: number;
};
export type AbilityStats = {
  window: AbilityWindowInfo;
  /** Đủ dữ liệu để phân tích: ≥ 20 lượt câu trắc nghiệm hoặc ≥ 3 câu Speaking/Writing đã có điểm */
  enoughData: boolean;
  /** Luôn đủ 4 kỹ năng: L, R, S, W */
  skills: AbilitySkill[];
  /** Trắc nghiệm theo Part (L1…L4, R5…R7) */
  parts: PartProgress[];
  /** Trắc nghiệm theo độ khó của từng kỹ năng */
  difficulties: AbilityDifficulty[];
  /** Hổng kiến thức nền: kỹ năng có ≥ 5 lượt câu Dễ mà đúng dưới 80% */
  foundationGaps: AbilityDifficulty[];
  /** Mọi chủ đề đã làm, yếu nhất trước */
  topics: AbilityTopic[];
  /** Speaking/Writing theo dạng câu */
  openParts: AbilityOpenPart[];
  /** Speaking/Writing theo tiêu chí (0–5) */
  criteria: AbilityCriterion[];
  /** Điểm yếu ưu tiên (chủ đề, dạng câu, tiêu chí), tối đa 5: hụt ngưỡng nhiều nhất trước, rồi nhiều câu hơn, rồi xu hướng giảm */
  weaknesses: AbilityItemView[];
  /** Điểm mạnh, tối đa 5 (tối đa 3 chủ đề), cao nhất trước */
  strengths: AbilityItemView[];
  thresholds: AbilityThresholds;
};
export type ExplanationOption = {
  label: string;
  /** Vì sao phương án này đúng hoặc sai */
  reason: string;
};
export type ExplanationKeyPoint = {
  /** Từ, cụm từ hoặc điểm ngữ pháp */
  term: string;
  /** Nghĩa và cách dùng */
  note: string;
};
export type AiQuota = {
  /** Số lượt mỗi ngày */
  limit: number;
  /** Đã dùng hôm nay (lấy từ cache không tính) */
  used: number;
  remaining: number;
  /** Lúc có lượt mới: 0h giờ Thái Bình Dương (14h hoặc 15h giờ Việt Nam) */
  resetAt: string;
};
export type AiExplanation = {
  examQuestionId: string;
  /** Vì sao đáp án đúng là đúng */
  summary: string;
  /** Mỗi phương án một mục */
  options: ExplanationOption[];
  /** Từ vựng, ngữ pháp cần nhớ (≤ 5) */
  keyPoints: ExplanationKeyPoint[];
  /** Mẹo làm dạng câu này */
  tip: string;
  /** "fake" khi chưa có API key */
  model: string;
  /** Lúc AI sinh lời giải thích */
  generatedAt: string;
  /** true: lấy từ cache, không tính lượt */
  cached: boolean;
  quota: AiQuota;
};
export type AiQuotas = {
  /** Giải thích đáp án bằng AI */
  explanation: AiQuota;
  /** Số câu Speaking/Writing được AI chấm (tính cả chấm lại); hết thì câu chờ ngày mới */
  swGrading: AiQuota;
  /** Phân tích năng lực bằng AI */
  analysis: AiQuota;
};
export type AiAnalysisStatus = 'PENDING' | 'DONE';
export type AiAnalysisSource = 'AI' | 'RULE';
export type AiAnalysisFallback = 'AI_ERROR' | 'AI_BUDGET_EXHAUSTED' | 'USER_QUOTA_EXCEEDED';
export type AnalysisWeaknessNoteView = {
  kind: AbilityItemKind;
  skill: Skill;
  part: number | null;
  parts: number[];
  topicId: string | null;
  criterion: string | null;
  name: string;
  /** Vì sao có thể yếu */
  explanation: string;
  /** 2–3 việc nên làm */
  actions: string[];
};
export type AnalysisContentView = {
  /** Nhận xét tổng quan */
  summary: string;
  /** Đúng các điểm yếu của stats.weaknesses, cùng thứ tự; con số lấy từ stats */
  weaknesses: AnalysisWeaknessNoteView[];
  /** Ghi nhận điểm mạnh; "" khi không có */
  strengths: string;
  /** Lưu ý (bỏ trống nhiều, hổng kiến thức nền), ≤ 3 */
  notes: string[];
};
export type AiAnalysisView = {
  id: string;
  /** PENDING: đang chạy nền (hỏi lại sau vài giây) · DONE: xong */
  status: AiAnalysisStatus;
  /** AI: do AI viết · RULE: lời khuyên soạn sẵn theo quy tắc; null khi đang chạy */
  source: AiAnalysisSource | null;
  /** Chỉ khi RULE: AI_ERROR (AI lỗi hoặc trả sai cấu trúc) · AI_BUDGET_EXHAUSTED (hệ thống tạm hết lượt AI) · USER_QUOTA_EXCEEDED (học viên hết lượt trong lúc chờ) */
  fallbackReason: AiAnalysisFallback | null;
  /** null khi đang chạy */
  content: AnalysisContentView | null;
  /** Số liệu năng lực tại lúc yêu cầu phân tích */
  stats: AbilityStats;
  /** "fake" khi chưa có API key; null khi đang chạy hoặc theo quy tắc */
  model: string | null;
  createdAt: string;
  completedAt: string | null;
};
export type AiAnalysisRequest = {
  analysis: AiAnalysisView;
  /** true: số liệu không đổi so với lần AI phân tích gần nhất, trả lại kết quả đó, không tính lượt */
  reused: boolean;
  /** Lượt phân tích bằng AI hôm nay */
  quota: AiQuota;
};
export type AiAnalysisLatest = {
  /** Lần phân tích mới nhất; null khi chưa phân tích lần nào */
  analysis: AiAnalysisView | null;
  /** true: học viên đã làm thêm bài (số liệu hiện tại khác lần phân tích này), nên mời phân tích lại */
  statsChanged: boolean;
  /** Lượt phân tích bằng AI hôm nay */
  quota: AiQuota;
};
export type PracticeSuggestionReason = 'WEAK' | 'INSUFFICIENT_DATA';
export type PracticeSuggestion = {
  topicId: string;
  name: string;
  skill: Skill;
  parts: number[];
  /** Số câu đang dùng trong ngân hàng */
  activeQuestions: number;
  /** Số câu đang dùng mà học viên chưa làm lần nào */
  unseenQuestions: number;
  /** % đúng trong 90 ngày; null khi chưa làm câu nào của chủ đề */
  accuracy: number | null;
  /** Số lượt câu đã làm trong 90 ngày */
  total: number;
  /** Đánh giá theo số liệu năng lực; null khi chưa làm */
  assessment: AbilityAssessment | null;
  severity: AbilitySeverity | null;
  /** WEAK: chủ đề đang yếu · INSUFFICIENT_DATA: đã làm ít câu, nên làm thêm để có số liệu */
  reason: PracticeSuggestionReason;
};
export type PracticeTopicOption = {
  topicId: string;
  name: string;
  skill: Skill;
  parts: number[];
  /** Số câu đang dùng trong ngân hàng */
  activeQuestions: number;
  /** Số câu đang dùng mà học viên chưa làm lần nào */
  unseenQuestions: number;
  /** % đúng trong 90 ngày; null khi chưa làm câu nào của chủ đề */
  accuracy: number | null;
  /** Số lượt câu đã làm trong 90 ngày */
  total: number;
  /** Đánh giá theo số liệu năng lực; null khi chưa làm */
  assessment: AbilityAssessment | null;
  severity: AbilitySeverity | null;
};
export type PracticeTopicAdvice = {
  topicId: string;
  /** Vì sao có thể yếu */
  explanation: string;
  /** Việc nên làm */
  actions: string[];
};
export type PracticeDailyQuota = {
  limit: number;
  /** Số bộ đã tạo hôm nay (kể cả bộ đã bỏ) */
  used: number;
  remaining: number;
  /** 0h ngày mai giờ Việt Nam */
  resetAt: string;
};
export type PracticeSetStatus = 'IN_PROGRESS' | 'NOT_SUBMITTED' | 'SUBMITTED';
export type PracticeLastResult = {
  attemptId: string;
  submittedAt: string;
  /** % câu đúng */
  scaledScore: number | null;
  correctCount: number;
};
export type PracticeSetItem = {
  /** Id bộ (cũng là id đề để làm lại) */
  id: string;
  title: string;
  createdAt: string;
  questionCount: number;
  skills: Skill[];
  /** IN_PROGRESS: đang có bài làm dở · NOT_SUBMITTED: chưa nộp lần nào (bài đầu đã hủy) · SUBMITTED: đã nộp ít nhất một lần, không có bài dở */
  status: PracticeSetStatus;
  /** Bài đang làm dở */
  inProgressAttemptId: string | null;
  /** Số lần đã nộp */
  attemptCount: number;
  /** Lần nộp gần nhất */
  lastResult: PracticeLastResult | null;
};
export type PracticeRecommendations = {
  /** Tối đa 5: chủ đề yếu (hụt ngưỡng nhiều trước, rồi nhiều câu hơn, rồi đang giảm); không có chủ đề yếu thì chủ đề chưa đủ mẫu. Bỏ chủ đề không còn câu đang dùng */
  suggestions: PracticeSuggestion[];
  /** Mọi chủ đề Listening/Reading có câu đang dùng (tự chọn), theo kỹ năng rồi tên */
  topics: PracticeTopicOption[];
  /** Theo lần phân tích năng lực gần nhất */
  advice: PracticeTopicAdvice[];
  questionCounts: number[];
  maxTopics: number;
  /** Chọn được ít hơn thì không tạo bộ */
  minQuestions: number;
  quota: PracticeDailyQuota;
  /** Bộ đang làm dở: phải làm tiếp hoặc bỏ trước khi tạo bộ mới */
  unfinished: PracticeSetItem | null;
};
export type PracticeSetCreated = {
  practiceSet: PracticeSetItem;
  /** Bài làm vừa bắt đầu: mở ngay màn làm bài */
  attemptId: string;
  /** Số câu học viên chọn */
  requestedCount: number;
  /** Số câu thực tế (ít hơn requestedCount khi ngân hàng không đủ câu) */
  questionCount: number;
  quota: PracticeDailyQuota;
};
export type CreatePracticeSetDto = {
  /** Chủ đề Listening/Reading, theo thứ tự ưu tiên (số câu chia đều, dư cho chủ đề đầu) */
  topicIds: string[];
  questionCount: 10 | 20 | 30;
};
export type PracticeSetDiscarded = {
  /** true: bộ chưa nộp lần nào nên bị xóa · false: bộ đã nộp trước đó, chỉ hủy bài làm lại đang dở */
  removed: boolean;
};
export type KnowledgeStats = {
  /** Tổng số ghi chú */
  notes: number;
  ready: number;
  processing: number;
  failed: number;
  disabled: number;
  /** Lời giải thích câu hỏi đã có trong kho */
  explanations: number;
};
export type KnowledgeSearchHit = {
  noteId: string;
  title: string;
  /** Đoạn khớp với câu hỏi */
  content: string;
  /** Mức liên quan, càng gần 1 càng liên quan */
  similarity: number;
  /** Vượt ngưỡng: chatbot sẽ dùng đoạn này */
  relevant: boolean;
};
export type KnowledgeSearchResult = {
  /** Ngưỡng liên quan đang dùng */
  minSimilarity: number;
  /** Liên quan nhất trước, tối đa 4 đoạn */
  hits: KnowledgeSearchHit[];
};
export type SearchKnowledgeDto = {
  question: string;
};
export type KnowledgeNoteCategory = 'GRAMMAR' | 'VOCABULARY' | 'STRATEGY';
export type KnowledgeNoteStatus = 'PROCESSING' | 'READY' | 'FAILED' | 'DISABLED';
export type KnowledgeNoteItem = {
  id: string;
  title: string;
  category: KnowledgeNoteCategory;
  /** null: dùng chung */
  skill: Skill | null;
  part: number | null;
  /** false: chatbot không dùng */
  isActive: boolean;
  /** PROCESSING: chờ tạo vector · READY: chatbot tìm thấy được · FAILED: tự thử lại */
  status: KnowledgeNoteStatus;
  /** Gửi lại trong PATCH để kiểm tra xung đột */
  updatedAt: string;
};
export type KnowledgeNoteDetail = {
  id: string;
  title: string;
  category: KnowledgeNoteCategory;
  /** null: dùng chung */
  skill: Skill | null;
  part: number | null;
  /** false: chatbot không dùng */
  isActive: boolean;
  /** PROCESSING: chờ tạo vector · READY: chatbot tìm thấy được · FAILED: tự thử lại */
  status: KnowledgeNoteStatus;
  /** Gửi lại trong PATCH để kiểm tra xung đột */
  updatedAt: string;
  content: string;
  createdAt: string;
};
export type CreateKnowledgeNoteDto = {
  title: string;
  category: KnowledgeNoteCategory;
  /** null: dùng chung */
  skill?: Skill | null;
  /** Phải thuộc kỹ năng đã chọn */
  part?: number | null;
  content: string;
  /** false: lưu nhưng chatbot chưa dùng */
  isActive?: boolean;
};
export type UpdateKnowledgeNoteDto = {
  title?: string;
  category?: KnowledgeNoteCategory;
  /** null: dùng chung */
  skill?: Skill | null;
  /** Phải thuộc kỹ năng đã chọn */
  part?: number | null;
  content?: string;
  /** false: lưu nhưng chatbot chưa dùng */
  isActive?: boolean;
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
};
export type ChatStatus = {
  /** true: đang thi tính giờ, khóa toàn bộ trợ giảng tới khi nộp bài */
  lockedByExam: boolean;
  /** true: chưa có GEMINI_API_KEY, câu trả lời là dữ liệu mẫu */
  simulated: boolean;
  quota: AiQuota;
  /** Hội thoại đang có câu trả lời dở; mỗi lúc chỉ trả lời một câu */
  activeConversationId: string | null;
};
export type ChatQuestionRef = {
  attemptId: string;
  examQuestionId: string;
  skill: Skill;
  part: number;
};
export type ChatConversationDetail = {
  id: string;
  /** null: hội thoại chung chưa có tin nào */
  title: string | null;
  /** null: hỏi chung */
  question: ChatQuestionRef | null;
  /** true: câu này nằm trong bài đang luyện, nộp bài xong mới xem và hỏi tiếp được */
  locked: boolean;
  createdAt: string;
  lastMessageAt: string | null;
  /** Số câu ở trang xem lại; null: hỏi chung */
  questionNumber: number | null;
  /** true: câu trắc nghiệm học viên đã chọn sai (để gợi ý câu hỏi) */
  answeredWrong: boolean;
};
export type OpenChatConversationDto = {
  /** Bài đã nộp; bỏ trống cả hai trường để hỏi chung */
  attemptId?: string;
  /** Câu trong đề của bài làm đó */
  examQuestionId?: string;
};
export type ChatConversationItem = {
  id: string;
  /** null: hội thoại chung chưa có tin nào */
  title: string | null;
  /** null: hỏi chung */
  question: ChatQuestionRef | null;
  /** true: câu này nằm trong bài đang luyện, nộp bài xong mới xem và hỏi tiếp được */
  locked: boolean;
  createdAt: string;
  lastMessageAt: string | null;
};
export type RenameChatConversationDto = {
  title: string;
};
export type ChatRole = 'USER' | 'ASSISTANT';
export type ChatMessageStatus = 'STREAMING' | 'DONE' | 'STOPPED' | 'INCOMPLETE' | 'FAILED';
export type KnowledgeSource = 'NOTE' | 'EXPLANATION';
export type ChatSource = {
  source: KnowledgeSource;
  /** Id ghi chú hoặc id câu hỏi */
  id: string;
  /** Lời giải thích còn xem được: "Câu 112 · tên đề" */
  title: string;
  /** false: tài liệu đã bị tắt, bị xóa hoặc hiện không được xem */
  available: boolean;
  /** Lời giải thích: bài làm để mở câu này ở trang xem lại */
  attemptId: string | null;
  examQuestionId: string | null;
};
export type ChatMessageItem = {
  id: string;
  /** Thứ tự trong hội thoại, dùng làm con trỏ phân trang (before) */
  seq: number;
  role: ChatRole;
  /** STREAMING: đang trả lời · DONE · STOPPED: học viên bấm dừng · INCOMPLETE: lỗi giữa chừng, giữ phần đã có · FAILED: lỗi khi chưa có chữ, bấm thử lại được */
  status: ChatMessageStatus;
  content: string;
  /** Tài liệu đã đưa cho AI ở câu trả lời này */
  sources: ChatSource[];
  createdAt: string;
};
export type ChatMessagePage = {
  /** Cũ trước, mới sau */
  items: ChatMessageItem[];
  /** Còn tin cũ hơn: gọi tiếp với before = seq của tin đầu danh sách */
  hasMore: boolean;
};
export type ChatExchange = {
  /** Tin của học viên */
  message: ChatMessageItem;
  /** Câu trả lời, thường ở trạng thái STREAMING; chữ tới qua Socket.IO /chat */
  reply: ChatMessageItem;
  quota: AiQuota;
};
export type SendChatMessageDto = {
  /** Trình duyệt sinh cho mỗi lần gửi; gửi lại cùng mã thì trả tin cũ, không tạo thêm */
  clientId: string;
  content: string;
};
export type ChatNoteSource = {
  id: string;
  title: string;
  /** Markdown */
  content: string;
};
export type ManagedRole = 'STUDENT' | 'TEACHER';
export type AdminUserListItem = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: ManagedRole;
  status: UserStatus;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};
export type ExportFormat = 'csv' | 'xlsx';
export type ExportAdminUsersDto = {
  /** Tìm theo họ tên hoặc email (không phân biệt hoa thường) */
  q?: string;
  role?: ManagedRole;
  status?: UserStatus;
  sort?:
    | 'createdAt:desc'
    | 'createdAt:asc'
    | 'lastLoginAt:desc'
    | 'lastLoginAt:asc'
    | 'fullName:asc'
    | 'fullName:desc'
    | 'email:asc'
    | 'email:desc';
  format?: ExportFormat;
};
export type AdminTeacherProfile = {
  organization: string;
  specialization: string;
  /** Đã được admin duyệt hồ sơ giáo viên */
  isApproved: boolean;
};
export type AdminUserDetail = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: ManagedRole;
  status: UserStatus;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  /** false: tài khoản chỉ đăng nhập bằng Google */
  hasPassword: boolean;
  /** true: đã liên kết đăng nhập bằng Google */
  googleLinked: boolean;
  mustChangePassword: boolean;
  termsAcceptedAt: string | null;
  /** Gửi lại trong PATCH để kiểm tra xung đột */
  updatedAt: string;
  /** null nếu không phải học viên */
  student: StudentProfile | null;
  /** null nếu không phải giáo viên */
  teacher: AdminTeacherProfile | null;
};
export type AdminUpdateUserDto = {
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
  fullName?: string;
  /** Điểm TOEIC mục tiêu, bước 5 điểm (chỉ học viên) */
  targetScore?: number;
  /** Chỉ giáo viên */
  organization?: string;
  /** Chỉ giáo viên */
  specialization?: string;
};
export type LockUserDto = {
  reason?: string;
};
export type AuditLogActor = {
  id: string;
  fullName: string;
  email: string;
  role: RoleCode;
};
export type AuditLogListItem = {
  id: string;
  createdAt: string;
  action: string;
  entity: string;
  entityId: string | null;
  ipAddress: string | null;
  /** null khi tài khoản thực hiện đã bị xóa */
  actor: AuditLogActor | null;
};
export type AuditFilterOption = {
  value: string;
  label: string;
};
export type AuditLogFilterOptions = {
  /** Hành động đã có trong nhật ký */
  actions: AuditFilterOption[];
  /** Loại đối tượng đã có trong nhật ký */
  entities: AuditFilterOption[];
};
export type ExportAuditLogsDto = {
  /** Từ thời điểm (ISO 8601, tính cả mốc này) */
  from?: string;
  /** Đến thời điểm (ISO 8601, tính cả mốc này) */
  to?: string;
  /** Người thực hiện */
  actorId?: string;
  /** Tìm người thực hiện theo họ tên hoặc email */
  q?: string;
  /** Hành động, ví dụ user.lock */
  action?: string;
  /** Loại đối tượng, ví dụ user */
  entity?: string;
  /** Mã đối tượng bị tác động */
  entityId?: string;
  format?: 'csv' | 'xlsx';
};
export type AuditLogDetail = {
  id: string;
  createdAt: string;
  action: string;
  entity: string;
  entityId: string | null;
  ipAddress: string | null;
  /** null khi tài khoản thực hiện đã bị xóa */
  actor: AuditLogActor | null;
  /** Dữ liệu trước khi thay đổi */
  before: {
    [key: string]: any;
  } | null;
  /** Dữ liệu sau khi thay đổi */
  after: {
    [key: string]: any;
  } | null;
  /** Thông tin thêm, ví dụ lý do khóa tài khoản */
  meta: {
    [key: string]: any;
  } | null;
  userAgent: string | null;
};
export type DashboardRangeInfo = {
  from: string;
  to: string;
};
export type DashboardUsersByRole = {
  STUDENT: number;
  TEACHER: number;
  ADMIN: number;
};
export type DashboardUserStats = {
  /** Tổng số tài khoản hiện có */
  total: number;
  byRole: DashboardUsersByRole;
  /** Tài khoản tạo trong kỳ */
  newInRange: number;
  /** Tài khoản đang bị khóa */
  locked: number;
  /** Hồ sơ giáo viên đang chờ duyệt (hàng chờ ở trang Duyệt giáo viên) */
  pendingApproval: number;
};
export type DashboardExamStats = {
  published: number;
  draft: number;
  unpublished: number;
};
export type DashboardQuestionStats = {
  /** Câu hỏi chưa bị xóa */
  total: number;
  /** Câu hỏi đang dùng (ACTIVE) */
  active: number;
};
export type DashboardContentStats = {
  /** Đề thi chưa bị xóa theo trạng thái */
  exams: DashboardExamStats;
  questions: DashboardQuestionStats;
};
export type DashboardAttemptStats = {
  /** Lượt bắt đầu làm bài trong kỳ, tính cả lượt đã hủy */
  started: number;
  /** Trong số đó, lượt đã nộp bài */
  completed: number;
  /** completed / started (%): lượt hủy hoặc đang làm dở kéo tỉ lệ xuống; null khi chưa có lượt nào */
  completionRate: number | null;
  /** Điểm TB thang 990 của lượt làm cả đề TOEIC LR nộp trong kỳ; null khi chưa có lượt nào */
  averageToeicScore: number | null;
};
export type DashboardAiStats = {
  /** Lượt gọi AI trong kỳ */
  calls: number;
  /** Lượt lỗi hoặc AI trả sai định dạng */
  failed: number;
  /** failed / calls (%), null khi chưa có lượt nào */
  failureRate: number | null;
  inputTokens: number;
  outputTokens: number;
};
export type DashboardAccessStats = {
  /** Lượt đăng nhập thành công trong kỳ */
  logins: number;
  /** Số tài khoản có đăng nhập trong kỳ */
  activeUsers: number;
};
export type DashboardOverview = {
  range: DashboardRangeInfo;
  /** Thời điểm tổng hợp (có thể lấy từ cache) */
  generatedAt: string;
  users: DashboardUserStats;
  content: DashboardContentStats;
  attempts: DashboardAttemptStats;
  ai: DashboardAiStats;
  access: DashboardAccessStats;
};
export type DashboardGranularity = 'day' | 'week';
export type DashboardTrendPoint = {
  /** Ngày đầu mốc: chính ngày đó, hoặc thứ Hai của tuần */
  bucket: string;
  newUsers: number;
  /** Lượt bắt đầu làm bài, tính cả lượt đã hủy */
  attempts: number;
  aiCalls: number;
  /** Lượt đăng nhập thành công */
  logins: number;
};
export type DashboardTrends = {
  range: DashboardRangeInfo;
  granularity: DashboardGranularity;
  generatedAt: string;
  /** Tăng dần, đủ mọi mốc trong kỳ */
  points: DashboardTrendPoint[];
};
export type DashboardRefreshResult = {
  refreshedAt: string;
};
export type AiUsageSummary = {
  /** Lượt gọi model, kể cả lần thử lại và model dự phòng */
  calls: number;
  success: number;
  /** Lỗi khi gọi (429, 5xx, quá thời gian chờ…) */
  failed: number;
  /** Model trả kết quả sai cấu trúc */
  invalidOutput: number;
  /** % lượt thành công, làm tròn 1 chữ số; null khi chưa có lượt nào */
  successRate: number | null;
  inputTokens: number;
  /** Gồm cả token "suy nghĩ" */
  outputTokens: number;
  /** Độ trễ trung bình (ms) của lượt thành công */
  avgLatencyMs: number | null;
  /** 95% lượt thành công nhanh hơn mức này (ms) */
  p95LatencyMs: number | null;
  /** Số học viên đã dùng AI trong kỳ */
  users: number;
};
export type AiExplanationCacheStats = {
  /** Lượt xem lấy lời giải thích có sẵn, không gọi AI */
  hits: number;
  /** Lượt xem phải gọi AI */
  misses: number;
  /** % lượt lấy từ cache, làm tròn 1 chữ số; null khi chưa có lượt nào */
  hitRate: number | null;
};
export type AiUsagePoint = {
  /** Ngày đầu mốc (giờ Việt Nam) */
  bucket: string;
  /** Lượt gọi cho giải thích đáp án */
  explanation: number;
  /** Lượt gọi cho chấm Speaking/Writing */
  swGrading: number;
  /** Lượt gọi cho phân tích năng lực */
  analysis: number;
  /** Lượt gọi để trợ giảng AI trả lời */
  chat: number;
  /** Lượt gọi để tạo vector cho kho kiến thức, mỗi lượt gồm nhiều đoạn */
  embedding: number;
};
export type AiModelRole = 'PRIMARY' | 'FALLBACK' | 'OTHER';
export type AiModelUsage = {
  model: string;
  /** PRIMARY: model chính · FALLBACK: model dự phòng · OTHER: model không còn dùng */
  role: AiModelRole;
  calls: number;
  success: number;
};
export type AiErrorType =
  'RATE_LIMITED' | 'SERVER_ERROR' | 'TIMEOUT' | 'NETWORK' | 'INVALID_OUTPUT' | 'OTHER';
export type AiErrorCount = {
  /** RATE_LIMITED: hết lượt Google (429) · SERVER_ERROR: máy chủ AI lỗi/quá tải (5xx) · TIMEOUT: quá thời gian chờ · NETWORK: mất kết nối · INVALID_OUTPUT: sai cấu trúc · OTHER: lỗi khác */
  type: AiErrorType;
  count: number;
};
export type AiUsageStats = {
  range: DashboardRangeInfo;
  granularity: DashboardGranularity;
  generatedAt: string;
  /** true: chưa có GEMINI_API_KEY, kết quả AI là dữ liệu giả lập */
  simulated: boolean;
  summary: AiUsageSummary;
  /** Giải thích đáp án: lời giải thích đã có thì dùng lại cho mọi học viên */
  explanationCache: AiExplanationCacheStats;
  /** Tăng dần, đủ mọi mốc trong kỳ */
  points: AiUsagePoint[];
  /** Nhiều lượt nhất đứng trước */
  models: AiModelUsage[];
  /** Đủ mọi loại lỗi, loại không có là 0 */
  errors: AiErrorCount[];
};
export type AiTodayStats = {
  /** Lượt đã dùng hôm nay (yêu cầu thành công) */
  used: number;
  /** Tổng lượt AI mỗi ngày đang cấu hình */
  budget: number;
  explanationUsed: number;
  /** Giải thích đáp án, phân tích năng lực và trợ giảng dừng khi tổng lượt đã dùng chạm mức này */
  explanationCap: number;
  /** Lượt dùng cho phân tích năng lực */
  analysisUsed: number;
  /** Số tin trợ giảng AI đã trả lời */
  chatUsed: number;
  swGradingUsed: number;
  /** Số lượt giữ riêng cho chấm Speaking/Writing */
  swGradingReserved: number;
  /** Số đoạn đã tạo vector cho kho kiến thức, hạn mức riêng nên không nằm trong used */
  embeddingUsed: number;
  /** Số đoạn được tạo vector mỗi ngày */
  embeddingLimit: number;
  /** Lúc bộ đếm về 0: 0h giờ Thái Bình Dương (14h hoặc 15h giờ Việt Nam) */
  resetAt: string;
  /** true: chưa có GEMINI_API_KEY, kết quả AI là dữ liệu giả lập */
  simulated: boolean;
};
export type StudentActivitySummary = {
  /** Tổng số tài khoản học viên hiện có */
  totalStudents: number;
  /** Học viên đăng ký trong kỳ */
  newStudents: number;
  /** Học viên có đăng nhập trong kỳ */
  loggedInStudents: number;
  /** Học viên có nộp ít nhất một bài trong kỳ */
  activeStudents: number;
  /** Lượt nộp bài trong kỳ (cả đề và luyện Part) */
  submittedAttempts: number;
  /** Lượt nộp bài trung bình của một học viên có hoạt động */
  attemptsPerActiveStudent: number | null;
  /** Tổng thời gian làm bài (phút) của các lượt đã nộp */
  studyMinutes: number;
  /** Điểm TB thang 990 của lượt làm cả đề TOEIC Listening & Reading */
  lrAverage: number | null;
};
export type StudentActivityPoint = {
  /** Ngày đầu mốc */
  bucket: string;
  /** Lượt nộp bài */
  attempts: number;
  /** Số học viên có nộp bài trong mốc */
  activeStudents: number;
};
export type StudentActivityReport = {
  range: DashboardRangeInfo;
  granularity: DashboardGranularity;
  generatedAt: string;
  summary: StudentActivitySummary;
  /** Tăng dần, đủ mọi mốc trong kỳ */
  points: StudentActivityPoint[];
};
export type StudentActivityRow = {
  userId: string;
  fullName: string;
  email: string;
  status: UserStatus;
  registeredAt: string;
  lastLoginAt: string | null;
  /** Lượt nộp bài trong kỳ */
  attempts: number;
  /** Trong đó: làm cả đề */
  fullAttempts: number;
  /** Trong đó: luyện theo Part */
  partAttempts: number;
  /** Số đề khác nhau đã nộp */
  exams: number;
  /** Điểm TB TOEIC LR (thang 990) */
  lrAverage: number | null;
  /** Điểm cao nhất TOEIC LR */
  lrBest: number | null;
  /** Điểm TB Speaking (0–200) */
  speakingAverage: number | null;
  /** Điểm TB Writing (0–200) */
  writingAverage: number | null;
  /** Tổng thời gian làm bài (phút) */
  studyMinutes: number;
  lastAttemptAt: string | null;
};
export type StudentActivity = 'active' | 'inactive' | 'all';
export type StudentActivitySort =
  | 'attempts:desc'
  | 'attempts:asc'
  | 'lastAttemptAt:desc'
  | 'lrAverage:desc'
  | 'studyMinutes:desc'
  | 'fullName:asc';
export type ExportStudentActivityDto = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  /** Gom số liệu theo ngày hoặc theo tuần (tuần bắt đầu thứ Hai) */
  granularity?: 'day' | 'week';
  /** Tìm theo họ tên hoặc email */
  q?: string;
  /** active: có nộp bài trong kỳ · inactive: không nộp bài nào · all: tất cả */
  activity?: StudentActivity;
  sort?: StudentActivitySort;
  format?: ExportFormat;
};
export type ContentUsageSummary = {
  /** Đề đang xuất bản (hiện trạng) */
  publishedExams: number;
  /** Đề có lượt làm bắt đầu trong kỳ */
  usedExams: number;
  /** Lượt bắt đầu làm bài trong kỳ, tính cả lượt hủy */
  startedAttempts: number;
  /** Trong số đó, lượt đã nộp */
  submittedAttempts: number;
  /** submitted / started (%) */
  completionRate: number | null;
  /** Câu hỏi đang dùng (ACTIVE) */
  activeQuestions: number;
  /** Câu hỏi có học viên trả lời trong kỳ */
  answeredQuestions: number;
  /** Câu ACTIVE chưa nằm trong đề nào */
  unusedQuestions: number;
};
export type ExamUsageBrief = {
  examId: string;
  title: string;
  started: number;
  submitted: number;
};
export type PartUsage = {
  skill: Skill;
  part: number;
  /** Lượt trả lời trong các bài đã nộp */
  answered: number;
  /** Listening/Reading: tỉ lệ đúng (%) · Speaking/Writing: điểm TB quy về % thang */
  scorePercent: number | null;
};
export type ContentUsageReport = {
  range: DashboardRangeInfo;
  generatedAt: string;
  summary: ContentUsageSummary;
  /** 10 đề có nhiều lượt nộp nhất */
  topExams: ExamUsageBrief[];
  /** Theo thứ tự L1…L4, R5…R7, S1…S5, W1…W3 */
  byPart: PartUsage[];
};
export type ExamUsageRow = {
  examId: string;
  title: string;
  /** Giáo viên soạn đề */
  authorName: string;
  scoringScale: ScoringScale;
  status: ExamStatus;
  publishedAt: string | null;
  questionCount: number;
  /** Lượt bắt đầu trong kỳ */
  started: number;
  /** Lượt đã nộp */
  submitted: number;
  /** Số học viên khác nhau */
  students: number;
  /** submitted / started (%) */
  completionRate: number | null;
  /** Điểm TB theo thang của đề, lượt làm cả đề đã có điểm */
  averageScore: number | null;
  /** Thời gian làm cả đề trung bình (phút) */
  averageMinutes: number | null;
};
export type ExamUsageSort =
  | 'submitted:desc'
  | 'started:desc'
  | 'completionRate:asc'
  | 'averageScore:desc'
  | 'publishedAt:desc'
  | 'title:asc';
export type QuestionUsageRow = {
  questionId: string;
  code: string | null;
  skill: Skill;
  part: number;
  type: QuestionType;
  difficulty: Difficulty;
  status: QuestionStatus;
  /** Câu đã bị xóa (vẫn giữ số liệu bài làm cũ) */
  deleted: boolean;
  /** Nội dung câu, tối đa 160 ký tự */
  excerpt: string;
  topicName: string;
  /** Lượt trả lời trong các bài đã nộp */
  answered: number;
  /** Lượt đúng (câu trắc nghiệm) */
  correct: number;
  /** Trắc nghiệm: tỉ lệ đúng (%) · Speaking/Writing: điểm TB quy về % thang */
  scorePercent: number | null;
};
export type QuestionUsageSort =
  'answered:desc' | 'scorePercent:asc' | 'scorePercent:desc' | 'code:asc';
export type ContentUsageTable = 'exams' | 'questions';
export type ExportContentUsageDto = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  format?: ExportFormat;
  /** Bảng xuất ra CSV (Excel luôn gồm cả hai bảng) */
  table?: ContentUsageTable;
  /** Bảng đề thi: tìm theo tên đề */
  q?: string;
  scale?: ScoringScale;
  examSort?: ExamUsageSort;
  /** Bảng câu hỏi */
  skill?: Skill;
  /** Bảng câu hỏi */
  part?: number;
  questionSort?: QuestionUsageSort;
};
export type AiExplanationSummary = {
  /** Câu trắc nghiệm đang dùng (ACTIVE) */
  questions: number;
  /** Trong đó, câu đã có giải thích AI */
  withExplanation: number;
  /** withExplanation / questions (%) */
  coverage: number | null;
  /** Giải thích sinh mới hoặc sinh lại trong kỳ */
  generatedInRange: number;
};
export type AiGradingStats = {
  /** Câu trả lời AI nhận chấm trong kỳ */
  assessed: number;
  /** AI chấm xong */
  done: number;
  /** AI chấm lỗi (hết số lần thử) */
  failed: number;
  /** Đang chờ chấm */
  pending: number;
  /** failed / (done + failed) (%) */
  failureRate: number | null;
  /** Lượt học viên bấm "Chấm lại" */
  regrades: number;
  /** Câu học viên yêu cầu giáo viên phúc khảo */
  reviewRequests: number;
  /** Câu có bản giáo viên chấm (ghi đè điểm AI) */
  teacherGraded: number;
  /** Điểm TB của AI, quy về % thang */
  aiMeanPercent: number | null;
  /** Cặp điểm chấm đối chiếu (giáo viên chấm khi chưa thấy điểm AI) */
  blindPairs: number;
  /** Độ lệch tuyệt đối TB giữa AI và giáo viên, % thang */
  maePercent: number | null;
  /** Độ lệch có dấu TB (dương: AI chấm cao hơn), % thang */
  biasPercent: number | null;
  /** Tỉ lệ AI chấm trùng điểm (%) */
  exactRate: number | null;
  /** Tỉ lệ lệch không quá 1 điểm (%) */
  withinOneRate: number | null;
  /** Điểm TB của giáo viên trên các cặp đối chiếu, % thang */
  teacherMeanPercent: number | null;
  /** Điểm TB của AI trên cùng các cặp đối chiếu, % thang */
  pairAiMeanPercent: number | null;
};
export type AiContentSummary = {
  explanation: AiExplanationSummary;
  grading: AiGradingStats;
};
export type AiGradingPart = {
  /** Câu trả lời AI nhận chấm trong kỳ */
  assessed: number;
  /** AI chấm xong */
  done: number;
  /** AI chấm lỗi (hết số lần thử) */
  failed: number;
  /** Đang chờ chấm */
  pending: number;
  /** failed / (done + failed) (%) */
  failureRate: number | null;
  /** Lượt học viên bấm "Chấm lại" */
  regrades: number;
  /** Câu học viên yêu cầu giáo viên phúc khảo */
  reviewRequests: number;
  /** Câu có bản giáo viên chấm (ghi đè điểm AI) */
  teacherGraded: number;
  /** Điểm TB của AI, quy về % thang */
  aiMeanPercent: number | null;
  /** Cặp điểm chấm đối chiếu (giáo viên chấm khi chưa thấy điểm AI) */
  blindPairs: number;
  /** Độ lệch tuyệt đối TB giữa AI và giáo viên, % thang */
  maePercent: number | null;
  /** Độ lệch có dấu TB (dương: AI chấm cao hơn), % thang */
  biasPercent: number | null;
  /** Tỉ lệ AI chấm trùng điểm (%) */
  exactRate: number | null;
  /** Tỉ lệ lệch không quá 1 điểm (%) */
  withinOneRate: number | null;
  /** Điểm TB của giáo viên trên các cặp đối chiếu, % thang */
  teacherMeanPercent: number | null;
  /** Điểm TB của AI trên cùng các cặp đối chiếu, % thang */
  pairAiMeanPercent: number | null;
  skill: Skill;
  part: number;
};
export type AiExplanationPart = {
  skill: Skill;
  part: number;
  questions: number;
  withExplanation: number;
  coverage: number | null;
  generatedInRange: number;
};
export type AiContentReport = {
  range: DashboardRangeInfo;
  generatedAt: string;
  summary: AiContentSummary;
  /** Theo thứ tự S1…S5, W1…W3 */
  gradingByPart: AiGradingPart[];
  /** Theo thứ tự L1…L4, R5…R7 */
  explanationsByPart: AiExplanationPart[];
};
export type AiContentTable = 'grading' | 'explanations';
export type ExportAiContentDto = {
  /** Từ ngày (giờ Việt Nam, tính cả ngày này). Mặc định 29 ngày trước "to". Kỳ tối đa 366 ngày */
  from?: string;
  /** Đến ngày (giờ Việt Nam, tính cả ngày này). Mặc định hôm nay */
  to?: string;
  /** Gom số liệu theo ngày hoặc theo tuần (tuần bắt đầu thứ Hai) */
  granularity?: 'day' | 'week';
  format?: ExportFormat;
  /** Bảng xuất ra CSV (Excel luôn gồm cả hai bảng) */
  table?: AiContentTable;
};
export type SettingEditor = {
  id: string;
  fullName: string;
};
export type ConversionPointDto = {
  /** LR: số câu đúng; SW: tỉ lệ % điểm thô */
  raw: number;
  /** Điểm quy đổi */
  score: number;
};
export type ScoringSettingsDto = {
  listening: ConversionPointDto[];
  reading: ConversionPointDto[];
  speaking: ConversionPointDto[];
  writing: ConversionPointDto[];
};
export type SettingConversionRule = {
  minScore: number;
  maxScore: number;
  /** Điểm là bội số của step */
  step: number;
};
export type SettingRange = {
  min: number;
  max: number;
};
export type ScoringRules = {
  listening: SettingConversionRule;
  reading: SettingConversionRule;
  speaking: SettingConversionRule;
  writing: SettingConversionRule;
  /** Số mốc của mỗi bảng */
  points: SettingRange;
};
export type ScoringSettingsView = {
  /** true: đang dùng đúng giá trị mặc định */
  isDefault: boolean;
  /** Gửi lại trong PATCH, reset để kiểm tra xung đột */
  updatedAt: string;
  /** null: chưa ai sửa */
  updatedBy: SettingEditor | null;
  values: ScoringSettingsDto;
  defaults: ScoringSettingsDto;
  rules: ScoringRules;
};
export type AiSettingsDto = {
  /** Tổng lượt gọi AI mỗi ngày của cả hệ thống */
  dailyBudget: number;
  /** Lượt giải thích đáp án của mỗi học viên mỗi ngày */
  explainDailyLimit: number;
  /** % tổng lượt giữ riêng cho chấm Speaking/Writing; giải thích đáp án chỉ dùng phần còn lại */
  swGradingReservedPercent: number;
  /** Số câu Speaking/Writing chấm bằng AI của mỗi học viên mỗi ngày (tính cả chấm lại) */
  swGradingDailyLimit: number;
  /** Lượt phân tích năng lực bằng AI của mỗi học viên mỗi ngày; dùng chung phần ngân sách với giải thích đáp án */
  analysisDailyLimit: number;
  /** Số tin gửi trợ giảng AI của mỗi học viên mỗi ngày; dùng chung phần ngân sách với giải thích đáp án */
  chatDailyLimit: number;
};
export type AiRanges = {
  dailyBudget: SettingRange;
  explainDailyLimit: SettingRange;
  swGradingReservedPercent: SettingRange;
  swGradingDailyLimit: SettingRange;
  analysisDailyLimit: SettingRange;
  chatDailyLimit: SettingRange;
};
export type AiSettingsView = {
  /** true: đang dùng đúng giá trị mặc định */
  isDefault: boolean;
  /** Gửi lại trong PATCH, reset để kiểm tra xung đột */
  updatedAt: string;
  /** null: chưa ai sửa */
  updatedBy: SettingEditor | null;
  values: AiSettingsDto;
  defaults: AiSettingsDto;
  ranges: AiRanges;
};
export type RecordingSettingsDto = {
  /** Số ngày giữ bản ghi âm Speaking sau khi nộp bài */
  retentionDays: number;
};
export type RecordingRanges = {
  retentionDays: SettingRange;
};
export type RecordingSettingsView = {
  /** true: đang dùng đúng giá trị mặc định */
  isDefault: boolean;
  /** Gửi lại trong PATCH, reset để kiểm tra xung đột */
  updatedAt: string;
  /** null: chưa ai sửa */
  updatedBy: SettingEditor | null;
  values: RecordingSettingsDto;
  defaults: RecordingSettingsDto;
  ranges: RecordingRanges;
};
export type AdminSettings = {
  scoring: ScoringSettingsView;
  ai: AiSettingsView;
  recording: RecordingSettingsView;
};
export type RecordingImpact = {
  /** Số bản ghi âm sẽ bị xóa ở lần dọn kế tiếp (3 giờ sáng) */
  recordingCount: number;
};
export type UpdateScoringSettingsDto = {
  listening: ConversionPointDto[];
  reading: ConversionPointDto[];
  speaking: ConversionPointDto[];
  writing: ConversionPointDto[];
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
};
export type UpdateAiSettingsDto = {
  /** Tổng lượt gọi AI mỗi ngày của cả hệ thống */
  dailyBudget: number;
  /** Lượt giải thích đáp án của mỗi học viên mỗi ngày */
  explainDailyLimit: number;
  /** % tổng lượt giữ riêng cho chấm Speaking/Writing; giải thích đáp án chỉ dùng phần còn lại */
  swGradingReservedPercent: number;
  /** Số câu Speaking/Writing chấm bằng AI của mỗi học viên mỗi ngày (tính cả chấm lại) */
  swGradingDailyLimit: number;
  /** Lượt phân tích năng lực bằng AI của mỗi học viên mỗi ngày; dùng chung phần ngân sách với giải thích đáp án */
  analysisDailyLimit: number;
  /** Số tin gửi trợ giảng AI của mỗi học viên mỗi ngày; dùng chung phần ngân sách với giải thích đáp án */
  chatDailyLimit: number;
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
};
export type UpdateRecordingSettingsDto = {
  /** Số ngày giữ bản ghi âm Speaking sau khi nộp bài */
  retentionDays: number;
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
};
export type SettingGroup = 'scoring' | 'ai' | 'recording';
export type ResetSettingsDto = {
  /** updatedAt nhận được lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
};
export type PublicSettings = {
  /** Số ngày giữ bản ghi âm Speaking */
  recordingRetentionDays: number;
};
export type AdminRoleItem = {
  id: string;
  code: RoleCode;
  name: string;
  description: string | null;
  /** true: ma trận cố định, chỉ xem (Quản trị viên) */
  fixed: boolean;
  userCount: number;
  /** Số quyền đang bật */
  grantedCount: number;
  /** Số quyền có thể cấp cho vai trò */
  totalCount: number;
  /** Phiên bản ma trận, gửi lại khi lưu (khóa lạc quan) */
  updatedAt: string;
};
export type PermissionAction = 'VIEW' | 'CREATE' | 'UPDATE' | 'DELETE';
export type PermissionActionColumn = {
  action: PermissionAction;
  label: string;
};
export type PermissionModule =
  | 'question'
  | 'exam'
  | 'grading'
  | 'attempt'
  | 'result'
  | 'ai-explanation'
  | 'ai-analysis'
  | 'ai-practice'
  | 'ai-chat'
  | 'regrade'
  | 'role'
  | 'user'
  | 'setting'
  | 'audit-log'
  | 'subject'
  | 'statistic'
  | 'report'
  | 'knowledge';
export type PermissionCell = {
  action: PermissionAction;
  /** null: hành động không áp dụng cho phân hệ (ô hiện mờ) */
  code: string | null;
  granted: boolean;
};
export type PermissionModuleRow = {
  module: PermissionModule;
  label: string;
  description: string;
  /** Quyền quản trị cốt lõi */
  core: boolean;
  /** Đủ 4 cột theo thứ tự actions */
  cells: PermissionCell[];
};
export type RolePermissionMatrix = {
  role: AdminRoleItem;
  actions: PermissionActionColumn[];
  /** Chỉ các phân hệ thuộc vai trò */
  modules: PermissionModuleRow[];
};
export type UpdateRolePermissionsDto = {
  /** Toàn bộ mã quyền được bật của vai trò (thay thế ma trận hiện tại) */
  permissions: string[];
  /** updatedAt của vai trò lần đọc gần nhất; đã có người sửa sau đó thì trả 409 */
  updatedAt: string;
};
export type TeacherAttemptStats = {
  /** Lượt bắt đầu trong kỳ, tính cả lượt đã hủy */
  started: number;
  /** Trong số đó, lượt đã nộp bài */
  completed: number;
  /** completed / started (%); null khi chưa có lượt nào */
  completionRate: number | null;
  /** Số học viên khác nhau có làm bài trong kỳ */
  students: number;
};
export type TeacherSkillResult = {
  skill: Skill;
  /** Listening/Reading: % câu đúng; Speaking/Writing: % điểm đạt được. Câu bỏ trống tính 0, câu chờ chấm chưa tính; null khi chưa có dữ liệu */
  percent: number | null;
  /** Số lượt câu đã tính vào percent */
  scored: number;
  /** Số lượt câu Speaking/Writing chờ chấm, chưa tính */
  pending: number;
};
export type TeacherExamOverview = {
  /** Đề của giáo viên, số hiện tại */
  exams: DashboardExamStats;
  attempts: TeacherAttemptStats;
  /** Luôn đủ 4 kỹ năng */
  skills: TeacherSkillResult[];
};
export type TeacherWrongQuestion = {
  questionId: string;
  code: string | null;
  skill: Skill;
  part: number;
  /** Nội dung câu, tối đa 160 ký tự */
  excerpt: string;
  topicName: string;
  /** Lượt trả lời (không tính bỏ trống) */
  answered: number;
  wrong: number;
  /** wrong / answered (%) */
  wrongPercent: number;
};
export type TeacherBankPart = {
  skill: Skill;
  part: number;
  /** Số câu dùng được để ghép đề trong ngân hàng chung */
  available: number;
  /** Trong số đó, câu do giáo viên này soạn */
  mine: number;
  /** Số câu của Part trong một đề TOEIC đầy đủ */
  required: number;
};
export type TeacherQuestionOverview = {
  /** Câu trắc nghiệm có tỉ lệ sai cao nhất trong các đề của giáo viên, trong kỳ */
  mostWrong: TeacherWrongQuestion[];
  /** Đủ mọi Part, theo thứ tự chuẩn */
  bank: TeacherBankPart[];
};
export type TeacherGradingOverview = {
  /** Số câu ở hàng chờ trang Chấm lại bài (mọi đề) */
  waiting: number;
};
export type TeacherDashboardOverview = {
  range: DashboardRangeInfo;
  /** Thời điểm tổng hợp số liệu trong kỳ (có thể lấy từ cache) */
  generatedAt: string;
  /** null khi không có quyền xem đề thi */
  exam: TeacherExamOverview | null;
  /** null khi không có quyền xem câu hỏi */
  question: TeacherQuestionOverview | null;
  /** null khi không có quyền xem bài cần chấm */
  grading: TeacherGradingOverview | null;
};
export type TeacherDashboardRefreshResult = {
  refreshedAt: string;
};
export const {
  useRegisterMutation,
  useRegisterTeacherMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useForgotPasswordMutation,
  useValidateResetTokenQuery,
  useResetPasswordMutation,
  useLoginMutation,
  useRefreshMutation,
  useLogoutMutation,
  useListMyApplicationsQuery,
  useResubmitApplicationMutation,
  useListTeacherApplicationsQuery,
  useGetTeacherApplicationQuery,
  useApproveTeacherApplicationMutation,
  useRejectTeacherApplicationMutation,
  useListNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useGetLoginHistoryQuery,
  useGiveVoiceConsentMutation,
  useChangePasswordMutation,
  useUploadAvatarMutation,
  useRemoveAvatarMutation,
  useListSubjectsQuery,
  useListTopicsQuery,
  useListAdminSubjectsQuery,
  useCreateSubjectMutation,
  useGetAdminSubjectQuery,
  useUpdateSubjectMutation,
  useDeleteSubjectMutation,
  useListAdminTopicsQuery,
  useCreateTopicMutation,
  useUpdateTopicMutation,
  useDeleteTopicMutation,
  useListQuestionsQuery,
  useCreateQuestionMutation,
  useGetQuestionQuery,
  useUpdateQuestionMutation,
  useDeleteQuestionMutation,
  useBulkDeleteQuestionsMutation,
  useListQuestionGroupsQuery,
  useCreateQuestionGroupMutation,
  useGetQuestionGroupQuery,
  useUpdateQuestionGroupMutation,
  useDeleteQuestionGroupMutation,
  useBulkDeleteQuestionGroupsMutation,
  useUploadQuestionMediaMutation,
  useRemoveQuestionMediaMutation,
  useUploadQuestionGroupMediaMutation,
  useRemoveQuestionGroupMediaMutation,
  useGetQuestionImportTemplateQuery,
  usePreviewQuestionImportMutation,
  useConfirmQuestionImportMutation,
  useGetQuestionImportErrorsQuery,
  useListExamsQuery,
  useCreateExamMutation,
  useGetExamQuery,
  useUpdateExamMutation,
  useDeleteExamMutation,
  useBulkDeleteExamsMutation,
  useAddSectionMutation,
  useRemoveSectionMutation,
  useAddQuestionsMutation,
  useRemoveQuestionMutation,
  useGetAutoFillCoverageQuery,
  usePreviewAutoFillMutation,
  useApplyAutoFillMutation,
  useValidateExamQuery,
  usePreviewExamQuery,
  usePublishExamMutation,
  useUnpublishExamMutation,
  useListPublishedExamsQuery,
  useGetPublishedExamQuery,
  useStartAttemptMutation,
  useListInProgressAttemptsQuery,
  useListAttemptHistoryQuery,
  useGetAttemptReviewQuery,
  useGetAttemptQuery,
  useSaveAnswerMutation,
  useSaveRecordingMutation,
  useSaveAudioPlayMutation,
  useSyncAnswersMutation,
  useSubmitAttemptMutation,
  useCancelAttemptMutation,
  useRegradeAssessmentMutation,
  useRequestAssessmentReviewMutation,
  useListTeacherAssessmentsQuery,
  useGetNextCalibrationQuery,
  useGetAssessmentAgreementQuery,
  useGetTeacherAssessmentQuery,
  useGradeTeacherAssessmentMutation,
  useGetScoreTrendQuery,
  useGetProgressSkillsQuery,
  useGetAbilityStatsQuery,
  useGetAiExplanationQuery,
  useGetMyAiQuotasQuery,
  useRequestAnalysisMutation,
  useGetLatestAnalysisQuery,
  useGetAnalysisQuery,
  useGetRecommendationsQuery,
  useCreatePracticeSetMutation,
  useListPracticeSetsQuery,
  useDiscardPracticeSetMutation,
  useGetKnowledgeStatsQuery,
  useSearchKnowledgeMutation,
  useListKnowledgeNotesQuery,
  useCreateKnowledgeNoteMutation,
  useGetKnowledgeNoteQuery,
  useUpdateKnowledgeNoteMutation,
  useDeleteKnowledgeNoteMutation,
  useRetryKnowledgeNoteMutation,
  useGetChatStatusQuery,
  useOpenChatConversationMutation,
  useListChatConversationsQuery,
  useGetChatConversationQuery,
  useRenameChatConversationMutation,
  useDeleteChatConversationMutation,
  useListChatMessagesQuery,
  useSendChatMessageMutation,
  useStopChatReplyMutation,
  useRetryChatReplyMutation,
  useGetChatNoteSourceQuery,
  useListAdminUsersQuery,
  useExportAdminUsersMutation,
  useGetAdminUserQuery,
  useUpdateAdminUserMutation,
  useLockAdminUserMutation,
  useUnlockAdminUserMutation,
  useGetAdminUserLoginHistoryQuery,
  useListAuditLogsQuery,
  useGetAuditLogFiltersQuery,
  useExportAuditLogsMutation,
  useGetAuditLogQuery,
  useGetOverviewQuery,
  useGetTrendsQuery,
  useRefreshDashboardMutation,
  useGetAiUsageQuery,
  useGetAiTodayQuery,
  useGetStudentActivityReportQuery,
  useListStudentActivityQuery,
  useExportStudentActivityMutation,
  useGetContentUsageReportQuery,
  useListExamUsageQuery,
  useListQuestionUsageQuery,
  useExportContentUsageMutation,
  useGetAiContentReportQuery,
  useExportAiContentMutation,
  useGetAdminSettingsQuery,
  useGetRecordingImpactQuery,
  useUpdateScoringSettingsMutation,
  useUpdateAiSettingsMutation,
  useUpdateRecordingSettingsMutation,
  useResetSettingsMutation,
  useGetPublicSettingsQuery,
  useListAdminRolesQuery,
  useGetRolePermissionsQuery,
  useUpdateRolePermissionsMutation,
  useGetTeacherOverviewQuery,
  useRefreshTeacherDashboardMutation,
} = injectedRtkApi;

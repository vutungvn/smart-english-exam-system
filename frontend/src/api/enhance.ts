import { mergeLatest } from '@/features/ai-chat/messages';
import { downloadResponse } from '@/lib/download';
import { api, type AdminSettings } from './generated';

// Codegen gửi body { file } dạng JSON, backend nhận multipart/form-data (field "file").
// Không tự đặt Content-Type: trình duyệt tự thêm boundary của multipart
function toFormData(file: Blob): FormData {
  const body = new FormData();
  body.append('file', file);
  return body;
}

const SUBJECT_TAGS = ['Admin Subjects', 'Subjects', 'Admin Audit Logs'] as const;

const KNOWLEDGE_TAGS = ['Admin Knowledge', 'Admin Audit Logs'] as const;

/**
 * Sửa cấu hình: số ngày giữ ghi âm công khai, lượt AI của học viên (cả lượt phân tích, trợ giảng), khối "Hôm nay" ở trang
 * Thống kê AI, nhật ký kiểm toán đổi theo
 */
const SETTINGS_TAGS = [
  'Settings',
  'AI Explanations',
  'AI Analyses',
  'AI Chat',
  'Admin AI',
  'Admin Audit Logs',
] as const;

/**
 * Mọi thao tác ghi cấu hình trả lại toàn bộ cấu hình: ghi thẳng vào cache thay vì tải lại
 * (không dùng tag 'Admin Settings')
 */
async function storeAdminSettings(
  _arg: unknown,
  {
    dispatch,
    queryFulfilled,
  }: {
    dispatch: (action: ReturnType<typeof api.util.upsertQueryData<'getAdminSettings'>>) => unknown;
    queryFulfilled: Promise<{ data: { success: true; status: number; data: AdminSettings } }>;
  },
): Promise<void> {
  const result = await queryFulfilled.catch(() => null);
  if (result) dispatch(api.util.upsertQueryData('getAdminSettings', undefined, result.data));
}

/**
 * Bổ sung cho endpoint do codegen sinh, không sửa generated.ts (sinh lại sẽ mất).
 * File này chạy một lần khi nạp store (xem store.ts), sửa thẳng định nghĩa endpoint
 * nên các hook lấy từ generated.ts (useUploadAvatarMutation...) dùng luôn bản đã sửa.
 */
export const enhancedApi = api.enhanceEndpoints({
  addTagTypes: ['Chat List', 'Chat Detail'],
  endpoints: {
    // Đăng ký giáo viên: multipart, các trường chữ kèm tệp minh chứng (field "credentials", tùy chọn)
    registerTeacher: {
      query: ({ credentials = [], ...fields }) => {
        const body = new FormData();
        for (const [key, value] of Object.entries(fields)) body.append(key, String(value));
        for (const file of credentials) body.append('credentials', file);
        return { url: '/api/v1/auth/register/teacher', method: 'POST', body };
      },
    },
    // Gửi lại hồ sơ giáo viên: multipart như đăng ký; mỗi tệp cũ giữ lại là một trường keepFileIds
    resubmitApplication: {
      query: ({ credentials = [], keepFileIds = [], organization, specialization }) => {
        const body = new FormData();
        body.append('organization', organization);
        body.append('specialization', specialization);
        for (const id of keepFileIds) body.append('keepFileIds', id);
        for (const file of credentials) body.append('credentials', file);
        return { url: '/api/v1/teacher/applications', method: 'POST', body };
      },
    },
    // Codegen gửi body { file } dạng JSON, backend nhận multipart/form-data (field "file")
    uploadAvatar: {
      query: ({ file }) => {
        const body = new FormData();
        body.append('file', file);
        // Không tự đặt Content-Type: trình duyệt tự thêm boundary của multipart
        return { url: '/api/v1/me/avatar', method: 'POST', body };
      },
    },
    // Thêm/sửa/xóa câu làm đổi số câu và danh sách câu của nhóm: tải lại cả dữ liệu nhóm.
    // Đổi trạng thái hay xóa câu, nhóm đang nằm trong đề làm đổi kết quả kiểm tra xuất bản của đề
    createQuestion: { invalidatesTags: ['Questions', 'Question Groups'] },
    updateQuestion: { invalidatesTags: ['Questions', 'Question Groups', 'Exams'] },
    deleteQuestion: { invalidatesTags: ['Questions', 'Question Groups', 'Exams'] },
    updateQuestionGroup: { invalidatesTags: ['Question Groups', 'Exams'] },
    // Xóa nhiều / xóa nhóm kèm câu: câu, nhóm cùng đổi; đề nháp chứa câu bị xóa đổi kết quả kiểm tra
    bulkDeleteQuestions: { invalidatesTags: ['Questions', 'Question Groups', 'Exams'] },
    deleteQuestionGroup: { invalidatesTags: ['Questions', 'Question Groups', 'Exams'] },
    bulkDeleteQuestionGroups: { invalidatesTags: ['Questions', 'Question Groups', 'Exams'] },

    // Tải/gỡ audio, ảnh của câu, nhóm: gửi multipart; đổi tệp làm đổi kết quả kiểm tra xuất bản
    // của đề chứa câu đó. Ghi ngay bản server trả về vào trang chi tiết để ô tệp không nháy lại
    // tệp cũ trong lúc chờ tải lại theo tag
    uploadQuestionMedia: {
      query: ({ id, kind, body: { file } }) => ({
        url: `/api/v1/teacher/questions/${id}/media/${kind}`,
        method: 'PUT',
        body: toFormData(file),
      }),
      invalidatesTags: ['Questions', 'Exams'],
      onQueryStarted: async ({ id }, { dispatch, queryFulfilled }) => {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(api.util.upsertQueryData('getQuestion', id, data));
      },
    },
    removeQuestionMedia: {
      invalidatesTags: ['Questions', 'Exams'],
      onQueryStarted: async ({ id }, { dispatch, queryFulfilled }) => {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(api.util.upsertQueryData('getQuestion', id, data));
      },
    },
    uploadQuestionGroupMedia: {
      query: ({ id, kind, body: { file } }) => ({
        url: `/api/v1/teacher/question-groups/${id}/media/${kind}`,
        method: 'PUT',
        body: toFormData(file),
      }),
      invalidatesTags: ['Question Groups', 'Exams'],
      onQueryStarted: async ({ id }, { dispatch, queryFulfilled }) => {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(api.util.upsertQueryData('getQuestionGroup', id, data));
      },
    },
    removeQuestionGroupMedia: {
      invalidatesTags: ['Question Groups', 'Exams'],
      onQueryStarted: async ({ id }, { dispatch, queryFulfilled }) => {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(api.util.upsertQueryData('getQuestionGroup', id, data));
      },
    },

    // Làm bài: lưu câu trả lời không được làm tải lại cả đề (getAttempt) sau mỗi lần chọn;
    // bắt đầu, nộp, hủy bài làm đổi số lượt và nút "Làm tiếp" ở danh sách đề
    saveAnswer: { invalidatesTags: [] },
    // Rút đề tự động: xem trước không ghi gì nên không làm mới đề, danh sách đề
    previewAutoFill: { invalidatesTags: [] },
    syncAnswers: { invalidatesTags: [] },
    // Vị trí đã nghe gửi vài giây một lần: không tải lại đề
    saveAudioPlay: { invalidatesTags: [] },
    // Bài nói Speaking: gửi multipart (field "file"); không tải lại đề sau mỗi câu như saveAnswer
    saveRecording: {
      query: ({ id, examQuestionId, body }) => ({
        url: `/api/v1/attempts/${id}/answers/${examQuestionId}/audio`,
        method: 'PUT',
        body: toFormData(body.file),
      }),
      invalidatesTags: [],
    },
    // (cả trợ giảng AI: khóa khi đang làm bài, nộp hoặc hủy thì mở lại)
    // Bài làm của bộ luyện tập AI đổi trạng thái bộ ở mục "Bộ luyện tập của tôi"
    startAttempt: { invalidatesTags: ['Attempts', 'Exam Catalog', 'AI Practice', 'AI Chat'] },
    // Nộp bài làm đổi điểm, tỉ lệ đúng ở trang Tiến độ và Trang chủ, gợi ý chủ đề cần luyện
    submitAttempt: {
      invalidatesTags: ['Attempts', 'Exam Catalog', 'Progress', 'AI Practice', 'AI Chat'],
    },
    // Đổi điểm mục tiêu thì đường mục tiêu trên biểu đồ điểm đổi theo
    updateProfile: { invalidatesTags: ['Me', 'Progress'] },
    cancelAttempt: { invalidatesTags: ['Attempts', 'Exam Catalog', 'AI Practice', 'AI Chat'] },
    // Tạo, bỏ bộ luyện tập kèm bắt đầu, hủy bài làm: mục "Làm tiếp" đổi theo
    createPracticeSet: { invalidatesTags: ['AI Practice', 'Attempts'] },
    discardPracticeSet: { invalidatesTags: ['AI Practice', 'Attempts'] },

    // Làm mới dashboard xóa cả bộ nhớ đệm thống kê AI (chung tiền tố ở backend)
    refreshDashboard: { invalidatesTags: ['Admin Dashboard', 'Admin AI'] },

    // Duyệt/từ chối hồ sơ giáo viên: trạng thái tài khoản (trang Người dùng), số chờ duyệt
    // (Tổng quan) và nhật ký kiểm toán đổi theo
    approveTeacherApplication: {
      invalidatesTags: [
        'Admin Teacher Applications',
        'Admin Users',
        'Admin Dashboard',
        'Admin Audit Logs',
      ],
    },
    rejectTeacherApplication: {
      invalidatesTags: ['Admin Teacher Applications', 'Admin Dashboard', 'Admin Audit Logs'],
    },

    // Giải thích bằng AI: phản hồi có sẵn số lượt còn lại, ghi luôn vào getMyAiQuotas để dòng
    // "Còn x/20 lượt" của các câu khác trên trang đổi theo; lỗi (hết lượt…) thì tải lại số lượt
    getAiExplanation: {
      onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) {
          dispatch(
            api.util.updateQueryData('getMyAiQuotas', undefined, (draft) => {
              draft.data.explanation = data.data.quota;
            }),
          );
        } else {
          void dispatch(
            api.endpoints.getMyAiQuotas.initiate(undefined, {
              forceRefetch: true,
              subscribe: false,
            }),
          );
        }
      },
    },

    // Trợ giảng AI: chữ trả lời tới qua Socket.IO và được ghi thẳng vào cache (features/ai-chat), nên
    // gửi, dừng, thử lại không tải lại tin nhắn; chỉ tên và thứ tự hội thoại đổi theo
    listChatConversations: { providesTags: ['AI Chat', 'Chat List'] },
    getChatConversation: { providesTags: ['AI Chat', 'Chat Detail'] },
    listChatMessages: {
      merge: (current, incoming) => ({
        ...incoming,
        data: mergeLatest(current.data, incoming.data),
      }),
    },
    openChatConversation: { invalidatesTags: [] },
    sendChatMessage: { invalidatesTags: ['Chat List', 'Chat Detail'] },
    stopChatReply: { invalidatesTags: [] },
    retryChatReply: { invalidatesTags: [] },
    renameChatConversation: { invalidatesTags: ['Chat List', 'Chat Detail'] },
    // Không tải lại hội thoại vừa xóa: khung đang mở sẽ báo nhầm là "không còn"
    deleteChatConversation: { invalidatesTags: ['Chat List'] },

    // Giáo viên chấm lại một câu: ghi ngay bản server trả về vào màn chấm (không nháy dữ liệu cũ),
    // hàng đợi tải lại theo tag
    // (cả bản mở thường và bản chấm đối chiếu: lưu xong thì bản AI hiện lại để so)
    gradeTeacherAssessment: {
      onQueryStarted: async ({ answerId }, { dispatch, queryFulfilled }) => {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (!data) return;
        dispatch(api.util.upsertQueryData('getTeacherAssessment', { answerId }, data));
        dispatch(
          api.util.upsertQueryData('getTeacherAssessment', { answerId, blind: 'true' }, data),
        );
      },
    },

    // Nhập câu hỏi từ tệp .zip
    previewQuestionImport: {
      query: ({ file }) => {
        const body = new FormData();
        body.append('file', file);
        return { url: '/api/v1/teacher/questions/import/preview', method: 'POST', body };
      },
      invalidatesTags: [],
    },
    // Nhập xong thì danh sách câu, nhóm (và số đếm ở sidebar) phải tải lại
    confirmQuestionImport: { invalidatesTags: ['Questions', 'Question Groups'] },
    // Hai route trả tệp: gọi bằng initiate(..., { subscribe: false }) khi bấm nút, tệp lưu thẳng
    // xuống máy, không giữ trong cache và không tự tải lại theo tag
    getQuestionImportTemplate: {
      query: () => ({
        url: '/api/v1/teacher/questions/import/template',
        responseHandler: downloadResponse('mau-nhap-cau-hoi.zip'),
      }),
      providesTags: [],
    },
    getQuestionImportErrors: {
      query: (token) => ({
        url: `/api/v1/teacher/questions/import/${token}/errors`,
        responseHandler: downloadResponse('loi-nhap-cau-hoi.xlsx'),
      }),
      providesTags: [],
    },

    // Cấu hình hệ thống
    updateScoringSettings: { invalidatesTags: SETTINGS_TAGS, onQueryStarted: storeAdminSettings },
    updateAiSettings: { invalidatesTags: SETTINGS_TAGS, onQueryStarted: storeAdminSettings },
    updateRecordingSettings: { invalidatesTags: SETTINGS_TAGS, onQueryStarted: storeAdminSettings },
    resetSettings: { invalidatesTags: SETTINGS_TAGS, onQueryStarted: storeAdminSettings },

    // Chương trình thi, chủ đề: danh sách công khai, chủ đề trong form câu hỏi của giáo viên và
    // nhật ký cùng đổi
    createSubject: { invalidatesTags: SUBJECT_TAGS },
    updateSubject: { invalidatesTags: SUBJECT_TAGS },
    deleteSubject: { invalidatesTags: SUBJECT_TAGS },
    createTopic: { invalidatesTags: SUBJECT_TAGS },
    updateTopic: { invalidatesTags: SUBJECT_TAGS },
    deleteTopic: { invalidatesTags: SUBJECT_TAGS },

    // Ghi chú của chatbot. Thử tìm kiếm không đổi ghi chú, chỉ tốn lượt tạo vector ở trang Thống kê AI
    createKnowledgeNote: { invalidatesTags: KNOWLEDGE_TAGS },
    updateKnowledgeNote: { invalidatesTags: KNOWLEDGE_TAGS },
    deleteKnowledgeNote: { invalidatesTags: KNOWLEDGE_TAGS },
    searchKnowledge: { invalidatesTags: ['Admin AI'] },

    // Ma trận quyền: danh sách vai trò (số quyền), ma trận và nhật ký cùng đổi
    updateRolePermissions: { invalidatesTags: ['Admin Roles', 'Admin Audit Logs'] },

    // Xuất nhật ký kiểm toán: tệp lưu thẳng xuống máy (không giữ Blob trong store). Việc xuất cũng
    // được ghi nhật ký (audit_log.export) nên invalidatesTags mặc định làm danh sách tải lại
    exportAuditLogs: {
      query: (body) => ({
        url: '/api/v1/admin/audit-logs/export',
        method: 'POST',
        body,
        responseHandler: downloadResponse(`nhat-ky-kiem-toan.${body.format ?? 'xlsx'}`),
      }),
    },

    // Xuất báo cáo, danh sách người dùng (SPRINT-70): tệp lưu thẳng xuống máy. Không làm báo cáo
    // tải lại (số liệu không đổi), chỉ nhật ký kiểm toán đổi vì có dòng report.export / user.export
    exportStudentActivity: {
      query: (body) => ({
        url: '/api/v1/admin/reports/student-activity/export',
        method: 'POST',
        body,
        responseHandler: downloadResponse(`bao-cao-hoat-dong-hoc-vien.${body.format ?? 'xlsx'}`),
      }),
      invalidatesTags: ['Admin Audit Logs'],
    },
    exportContentUsage: {
      query: (body) => ({
        url: '/api/v1/admin/reports/content-usage/export',
        method: 'POST',
        body,
        responseHandler: downloadResponse(`bao-cao-su-dung-noi-dung.${body.format ?? 'xlsx'}`),
      }),
      invalidatesTags: ['Admin Audit Logs'],
    },
    exportAiContent: {
      query: (body) => ({
        url: '/api/v1/admin/reports/ai-content/export',
        method: 'POST',
        body,
        responseHandler: downloadResponse(`bao-cao-noi-dung-ai.${body.format ?? 'xlsx'}`),
      }),
      invalidatesTags: ['Admin Audit Logs'],
    },
    exportAdminUsers: {
      query: (body) => ({
        url: '/api/v1/admin/users/export',
        method: 'POST',
        body,
        responseHandler: downloadResponse(`nguoi-dung.${body.format ?? 'xlsx'}`),
      }),
      invalidatesTags: ['Admin Audit Logs'],
    },
  },
});

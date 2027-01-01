import { HttpStatus } from '@nestjs/common';

/**
 * Mã lỗi trả về trong `error.code`. Mã riêng của từng module (AUTH_INVALID_CREDENTIALS,
 * EXAM_NOT_PUBLISHED...) thêm vào đây khi làm module đó, nhớ khai báo cả trong ERROR_CATALOG.
 */
export const ErrorCode = {
  // Chung
  BAD_REQUEST: 'BAD_REQUEST',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  VERSION_CONFLICT: 'VERSION_CONFLICT',
  GONE: 'GONE',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  UNPROCESSABLE_ENTITY: 'UNPROCESSABLE_ENTITY',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',

  // Auth
  AUTH_INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
  AUTH_EMAIL_NOT_VERIFIED: 'AUTH_EMAIL_NOT_VERIFIED',
  AUTH_ACCOUNT_PENDING_APPROVAL: 'AUTH_ACCOUNT_PENDING_APPROVAL',
  AUTH_ACCOUNT_LOCKED: 'AUTH_ACCOUNT_LOCKED',
  AUTH_REFRESH_TOKEN_INVALID: 'AUTH_REFRESH_TOKEN_INVALID',
  AUTH_EMAIL_ALREADY_EXISTS: 'AUTH_EMAIL_ALREADY_EXISTS',
  AUTH_TOKEN_INVALID: 'AUTH_TOKEN_INVALID',
  AUTH_TOO_MANY_LOGIN_ATTEMPTS: 'AUTH_TOO_MANY_LOGIN_ATTEMPTS',
  AUTH_CURRENT_PASSWORD_INCORRECT: 'AUTH_CURRENT_PASSWORD_INCORRECT',
  AUTH_PASSWORD_NOT_SET: 'AUTH_PASSWORD_NOT_SET',
  AUTH_PASSWORD_CHANGE_REQUIRED: 'AUTH_PASSWORD_CHANGE_REQUIRED',
  AUTH_GOOGLE_DISABLED: 'AUTH_GOOGLE_DISABLED',
  AUTH_GOOGLE_FAILED: 'AUTH_GOOGLE_FAILED',
  AUTH_GOOGLE_EMAIL_UNVERIFIED: 'AUTH_GOOGLE_EMAIL_UNVERIFIED',
  AUTH_GOOGLE_STUDENT_ONLY: 'AUTH_GOOGLE_STUDENT_ONLY',

  // Quản lý người dùng (admin)
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  ADMIN_ACCOUNT_PROTECTED: 'ADMIN_ACCOUNT_PROTECTED',
  USER_ALREADY_LOCKED: 'USER_ALREADY_LOCKED',
  USER_NOT_LOCKED: 'USER_NOT_LOCKED',

  // Nhật ký kiểm toán
  AUDIT_LOG_NOT_FOUND: 'AUDIT_LOG_NOT_FOUND',
  AUDIT_EXPORT_TOO_LARGE: 'AUDIT_EXPORT_TOO_LARGE',

  // Báo cáo, xuất danh sách người dùng (SPRINT-70)
  EXPORT_TOO_LARGE: 'EXPORT_TOO_LARGE',

  // Cấu hình hệ thống
  SETTING_GROUP_NOT_FOUND: 'SETTING_GROUP_NOT_FOUND',

  // Vai trò & ma trận quyền
  ROLE_NOT_FOUND: 'ROLE_NOT_FOUND',
  ROLE_PERMISSIONS_FIXED: 'ROLE_PERMISSIONS_FIXED',

  // Tệp
  STORAGE_UNAVAILABLE: 'STORAGE_UNAVAILABLE',
  AVATAR_INVALID_IMAGE: 'AVATAR_INVALID_IMAGE',
  MEDIA_LINK_INVALID: 'MEDIA_LINK_INVALID',
  MEDIA_RANGE_NOT_SATISFIABLE: 'MEDIA_RANGE_NOT_SATISFIABLE',
  MEDIA_INVALID_FILE: 'MEDIA_INVALID_FILE',

  // Ngân hàng câu hỏi
  SUBJECT_NOT_FOUND: 'SUBJECT_NOT_FOUND',
  SUBJECT_CODE_EXISTS: 'SUBJECT_CODE_EXISTS',
  SUBJECT_IN_USE: 'SUBJECT_IN_USE',
  SUBJECT_PROTECTED: 'SUBJECT_PROTECTED',
  TOPIC_NOT_FOUND: 'TOPIC_NOT_FOUND',
  TOPIC_NAME_EXISTS: 'TOPIC_NAME_EXISTS',
  TOPIC_IN_USE: 'TOPIC_IN_USE',
  TOPICS_NOT_SUPPORTED: 'TOPICS_NOT_SUPPORTED',
  QUESTION_NOT_FOUND: 'QUESTION_NOT_FOUND',
  QUESTION_GROUP_NOT_FOUND: 'QUESTION_GROUP_NOT_FOUND',
  QUESTION_GROUP_NOT_EMPTY: 'QUESTION_GROUP_NOT_EMPTY',
  QUESTION_GROUP_ORDER_TAKEN: 'QUESTION_GROUP_ORDER_TAKEN',
  QUESTION_CODE_TAKEN: 'QUESTION_CODE_TAKEN',
  QUESTION_IN_PUBLISHED_EXAM: 'QUESTION_IN_PUBLISHED_EXAM',
  QUESTION_IN_ACTIVE_ATTEMPT: 'QUESTION_IN_ACTIVE_ATTEMPT',
  QUESTION_OPTION_IN_USE: 'QUESTION_OPTION_IN_USE',

  // Nhập câu hỏi từ tệp .zip
  QUESTION_IMPORT_INVALID_FILE: 'QUESTION_IMPORT_INVALID_FILE',
  QUESTION_IMPORT_NOT_FOUND: 'QUESTION_IMPORT_NOT_FOUND',
  QUESTION_IMPORT_HAS_ERRORS: 'QUESTION_IMPORT_HAS_ERRORS',
  QUESTION_IMPORT_IN_PROGRESS: 'QUESTION_IMPORT_IN_PROGRESS',

  // Đề thi
  EXAM_NOT_FOUND: 'EXAM_NOT_FOUND',
  EXAM_SECTION_NOT_FOUND: 'EXAM_SECTION_NOT_FOUND',
  EXAM_QUESTION_NOT_FOUND: 'EXAM_QUESTION_NOT_FOUND',
  EXAM_PUBLISHED: 'EXAM_PUBLISHED',
  EXAM_SECTION_EXISTS: 'EXAM_SECTION_EXISTS',
  EXAM_QUESTION_DUPLICATE: 'EXAM_QUESTION_DUPLICATE',
  EXAM_NOT_PUBLISHABLE: 'EXAM_NOT_PUBLISHABLE',

  // Làm bài
  ATTEMPT_NOT_FOUND: 'ATTEMPT_NOT_FOUND',
  ATTEMPT_IN_PROGRESS: 'ATTEMPT_IN_PROGRESS',
  ATTEMPT_LIMIT_REACHED: 'ATTEMPT_LIMIT_REACHED',
  ATTEMPT_PART_PRACTICE_DISABLED: 'ATTEMPT_PART_PRACTICE_DISABLED',
  ATTEMPT_NOT_IN_PROGRESS: 'ATTEMPT_NOT_IN_PROGRESS',
  ATTEMPT_EXPIRED: 'ATTEMPT_EXPIRED',
  ATTEMPT_QUESTION_NOT_FOUND: 'ATTEMPT_QUESTION_NOT_FOUND',
  ATTEMPT_AUDIO_NOT_FOUND: 'ATTEMPT_AUDIO_NOT_FOUND',
  ATTEMPT_NOT_SUBMITTED: 'ATTEMPT_NOT_SUBMITTED',
  VOICE_CONSENT_REQUIRED: 'VOICE_CONSENT_REQUIRED',
  ATTEMPT_RECORDING_INVALID: 'ATTEMPT_RECORDING_INVALID',
  ATTEMPT_RECORDING_TOO_LONG: 'ATTEMPT_RECORDING_TOO_LONG',

  // Chấm Speaking/Writing
  ASSESSMENT_NOT_FOUND: 'ASSESSMENT_NOT_FOUND',
  ASSESSMENT_NOT_FAILED: 'ASSESSMENT_NOT_FAILED',
  ASSESSMENT_REGRADE_LIMIT: 'ASSESSMENT_REGRADE_LIMIT',
  ASSESSMENT_RECORDING_MISSING: 'ASSESSMENT_RECORDING_MISSING',
  ASSESSMENT_TEACHER_REVIEWED: 'ASSESSMENT_TEACHER_REVIEWED',
  ASSESSMENT_NOT_GRADED: 'ASSESSMENT_NOT_GRADED',
  ASSESSMENT_REVIEW_ALREADY_REQUESTED: 'ASSESSMENT_REVIEW_ALREADY_REQUESTED',
  ASSESSMENT_SCORE_OUT_OF_RANGE: 'ASSESSMENT_SCORE_OUT_OF_RANGE',

  // AI
  AI_QUOTA_EXCEEDED: 'AI_QUOTA_EXCEEDED',
  AI_UNAVAILABLE: 'AI_UNAVAILABLE',
  AI_EXPLANATION_NOT_SUPPORTED: 'AI_EXPLANATION_NOT_SUPPORTED',
  ANALYSIS_NOT_ENOUGH_DATA: 'ANALYSIS_NOT_ENOUGH_DATA',
  ANALYSIS_NOT_FOUND: 'ANALYSIS_NOT_FOUND',
  PRACTICE_SET_NOT_FOUND: 'PRACTICE_SET_NOT_FOUND',
  PRACTICE_SET_IN_PROGRESS: 'PRACTICE_SET_IN_PROGRESS',
  PRACTICE_SET_DAILY_LIMIT: 'PRACTICE_SET_DAILY_LIMIT',
  PRACTICE_SET_NOT_ENOUGH_QUESTIONS: 'PRACTICE_SET_NOT_ENOUGH_QUESTIONS',

  // Thông báo
  NOTIFICATION_NOT_FOUND: 'NOTIFICATION_NOT_FOUND',

  // Duyệt hồ sơ giáo viên
  TEACHER_APPLICATION_NOT_FOUND: 'TEACHER_APPLICATION_NOT_FOUND',
  TEACHER_APPLICATION_ALREADY_REVIEWED: 'TEACHER_APPLICATION_ALREADY_REVIEWED',
  TEACHER_APPLICATION_EMAIL_UNVERIFIED: 'TEACHER_APPLICATION_EMAIL_UNVERIFIED',
  TEACHER_APPLICATION_PENDING_EXISTS: 'TEACHER_APPLICATION_PENDING_EXISTS',
  TEACHER_APPLICATION_NOT_RESUBMITTABLE: 'TEACHER_APPLICATION_NOT_RESUBMITTABLE',

  // Kho kiến thức của chatbot
  KNOWLEDGE_NOTE_NOT_FOUND: 'KNOWLEDGE_NOTE_NOT_FOUND',

  // Trợ giảng AI
  CHAT_CONVERSATION_NOT_FOUND: 'CHAT_CONVERSATION_NOT_FOUND',
  CHAT_MESSAGE_NOT_FOUND: 'CHAT_MESSAGE_NOT_FOUND',
  CHAT_LOCKED_BY_EXAM: 'CHAT_LOCKED_BY_EXAM',
  CHAT_LOCKED_BY_PRACTICE: 'CHAT_LOCKED_BY_PRACTICE',
  CHAT_REPLY_IN_PROGRESS: 'CHAT_REPLY_IN_PROGRESS',
  CHAT_MESSAGE_NOT_RETRYABLE: 'CHAT_MESSAGE_NOT_RETRYABLE',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export interface ErrorDefinition {
  status: HttpStatus;
  message: string;
}

// Record<ErrorCode, ...> bắt buộc mã nào cũng có status + thông báo mặc định
export const ERROR_CATALOG: Record<ErrorCode, ErrorDefinition> = {
  [ErrorCode.BAD_REQUEST]: { status: HttpStatus.BAD_REQUEST, message: 'Yêu cầu không hợp lệ' },
  [ErrorCode.VALIDATION_ERROR]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Dữ liệu gửi lên không hợp lệ',
  },
  [ErrorCode.UNAUTHORIZED]: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Bạn cần đăng nhập để tiếp tục',
  },
  [ErrorCode.FORBIDDEN]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Bạn không có quyền thực hiện thao tác này',
  },
  [ErrorCode.NOT_FOUND]: { status: HttpStatus.NOT_FOUND, message: 'Không tìm thấy tài nguyên' },
  [ErrorCode.CONFLICT]: { status: HttpStatus.CONFLICT, message: 'Dữ liệu bị trùng hoặc xung đột' },
  [ErrorCode.VERSION_CONFLICT]: {
    status: HttpStatus.CONFLICT,
    message: 'Dữ liệu đã được cập nhật bởi người khác, vui lòng tải lại',
  },
  [ErrorCode.GONE]: { status: HttpStatus.GONE, message: 'Tài nguyên không còn khả dụng' },
  [ErrorCode.PAYLOAD_TOO_LARGE]: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    message: 'Dữ liệu gửi lên quá lớn',
  },
  [ErrorCode.UNPROCESSABLE_ENTITY]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Yêu cầu không thể xử lý',
  },
  [ErrorCode.TOO_MANY_REQUESTS]: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau',
  },
  [ErrorCode.INTERNAL_SERVER_ERROR]: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Đã có lỗi xảy ra, vui lòng thử lại sau',
  },
  [ErrorCode.SERVICE_UNAVAILABLE]: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'Dịch vụ tạm thời không khả dụng',
  },

  // Auth
  [ErrorCode.AUTH_INVALID_CREDENTIALS]: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Email hoặc mật khẩu không chính xác',
  },
  [ErrorCode.AUTH_EMAIL_NOT_VERIFIED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Tài khoản chưa xác minh email, vui lòng kiểm tra hộp thư',
  },
  // Phiên của giáo viên chưa được duyệt chỉ gọi được route xem hồ sơ duyệt (@AllowPendingApproval)
  [ErrorCode.AUTH_ACCOUNT_PENDING_APPROVAL]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Tài khoản giáo viên chưa được phê duyệt, bạn chỉ xem được trạng thái hồ sơ',
  },
  [ErrorCode.AUTH_ACCOUNT_LOCKED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Tài khoản đã bị khóa, vui lòng liên hệ quản trị viên',
  },
  [ErrorCode.AUTH_PASSWORD_CHANGE_REQUIRED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Bạn cần đổi mật khẩu trước khi tiếp tục sử dụng hệ thống',
  },
  [ErrorCode.AUTH_REFRESH_TOKEN_INVALID]: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
  },
  [ErrorCode.AUTH_EMAIL_ALREADY_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Email đã được sử dụng',
  },
  [ErrorCode.AUTH_TOKEN_INVALID]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Liên kết không hợp lệ hoặc đã hết hạn',
  },
  [ErrorCode.AUTH_TOO_MANY_LOGIN_ATTEMPTS]: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    message: 'Bạn đã nhập sai mật khẩu quá nhiều lần, vui lòng thử lại sau 15 phút',
  },
  [ErrorCode.AUTH_CURRENT_PASSWORD_INCORRECT]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Mật khẩu hiện tại không đúng',
  },
  [ErrorCode.AUTH_PASSWORD_NOT_SET]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Tài khoản chưa có mật khẩu, hãy dùng Quên mật khẩu để tạo mật khẩu',
  },
  [ErrorCode.AUTH_GOOGLE_DISABLED]: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'Đăng nhập bằng Google chưa được bật',
  },
  [ErrorCode.AUTH_GOOGLE_FAILED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Đăng nhập bằng Google không thành công, vui lòng thử lại',
  },
  [ErrorCode.AUTH_GOOGLE_EMAIL_UNVERIFIED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Email của tài khoản Google chưa được xác minh',
  },
  [ErrorCode.AUTH_GOOGLE_STUDENT_ONLY]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Đăng nhập bằng Google chỉ dành cho học viên, vui lòng dùng email và mật khẩu',
  },

  // Quản lý người dùng (admin)
  [ErrorCode.USER_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy người dùng',
  },
  [ErrorCode.ADMIN_ACCOUNT_PROTECTED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Không thể thao tác trên tài khoản quản trị viên',
  },
  [ErrorCode.USER_ALREADY_LOCKED]: {
    status: HttpStatus.CONFLICT,
    message: 'Tài khoản đã bị khóa trước đó',
  },
  [ErrorCode.USER_NOT_LOCKED]: {
    status: HttpStatus.CONFLICT,
    message: 'Tài khoản không ở trạng thái bị khóa',
  },

  // Nhật ký kiểm toán
  [ErrorCode.AUDIT_LOG_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy bản ghi nhật ký',
  },
  [ErrorCode.AUDIT_EXPORT_TOO_LARGE]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Quá nhiều bản ghi để xuất, hãy thu hẹp khoảng thời gian hoặc thêm điều kiện lọc',
  },

  // Báo cáo, xuất danh sách người dùng
  [ErrorCode.EXPORT_TOO_LARGE]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Quá nhiều dòng để xuất, hãy thu hẹp khoảng thời gian hoặc thêm điều kiện lọc',
  },

  // Cấu hình hệ thống
  [ErrorCode.SETTING_GROUP_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy nhóm cấu hình',
  },

  // Vai trò & ma trận quyền
  [ErrorCode.ROLE_NOT_FOUND]: { status: HttpStatus.NOT_FOUND, message: 'Không tìm thấy vai trò' },
  [ErrorCode.ROLE_PERMISSIONS_FIXED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Quyền của vai trò Quản trị viên là cố định, không chỉnh sửa được',
  },

  // Tệp
  [ErrorCode.STORAGE_UNAVAILABLE]: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'Kho lưu trữ tệp tạm thời không khả dụng, vui lòng thử lại sau',
  },
  [ErrorCode.AVATAR_INVALID_IMAGE]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Ảnh không hợp lệ, chỉ nhận ảnh JPEG, PNG hoặc WebP',
  },
  [ErrorCode.MEDIA_LINK_INVALID]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Liên kết tệp không hợp lệ hoặc đã hết hạn, vui lòng tải lại trang',
  },
  [ErrorCode.MEDIA_INVALID_FILE]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Tệp không hợp lệ: âm thanh phải là MP3, hình ảnh phải là JPG, PNG hoặc WebP',
  },
  [ErrorCode.MEDIA_RANGE_NOT_SATISFIABLE]: {
    status: HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
    message: 'Khoảng byte yêu cầu nằm ngoài kích thước tệp',
  },
  // Ngân hàng câu hỏi
  [ErrorCode.SUBJECT_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy chương trình thi',
  },
  [ErrorCode.SUBJECT_CODE_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Mã chương trình thi đã tồn tại',
  },
  [ErrorCode.SUBJECT_IN_USE]: {
    status: HttpStatus.CONFLICT,
    message: 'Chương trình đang có đề thi hoặc câu hỏi, hãy ẩn thay vì xóa',
  },
  [ErrorCode.SUBJECT_PROTECTED]: {
    status: HttpStatus.CONFLICT,
    message: 'Không thể ẩn hoặc xóa chương trình hệ thống',
  },
  [ErrorCode.TOPIC_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy chủ đề',
  },
  [ErrorCode.TOPIC_NAME_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Chương trình đã có chủ đề cùng tên',
  },
  [ErrorCode.TOPIC_IN_USE]: {
    status: HttpStatus.CONFLICT,
    message: 'Chủ đề đang có câu hỏi dùng',
  },
  [ErrorCode.TOPICS_NOT_SUPPORTED]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Chương trình này chưa thêm chủ đề được (hệ thống mới hỗ trợ cấu trúc đề TOEIC)',
  },
  [ErrorCode.QUESTION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy câu hỏi',
  },
  [ErrorCode.QUESTION_GROUP_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy nhóm câu hỏi',
  },
  [ErrorCode.QUESTION_GROUP_NOT_EMPTY]: {
    status: HttpStatus.CONFLICT,
    message: 'Nhóm còn câu hỏi, hãy xóa các câu trong nhóm trước',
  },
  [ErrorCode.QUESTION_GROUP_ORDER_TAKEN]: {
    status: HttpStatus.CONFLICT,
    message: 'Vị trí này trong nhóm đã có câu hỏi khác',
  },
  [ErrorCode.QUESTION_CODE_TAKEN]: {
    status: HttpStatus.CONFLICT,
    message: 'Mã câu hỏi đã có trong ngân hàng, vui lòng xem trước lại tệp',
  },
  [ErrorCode.QUESTION_OPTION_IN_USE]: {
    status: HttpStatus.CONFLICT,
    message: 'Phương án đã có học viên chọn khi làm bài, không bỏ được. Hãy giữ đủ các phương án',
  },
  [ErrorCode.QUESTION_IN_PUBLISHED_EXAM]: {
    status: HttpStatus.CONFLICT,
    message: 'Câu hỏi đang nằm trong đề đã xuất bản, hãy gỡ xuất bản đề trước khi xóa',
  },
  [ErrorCode.QUESTION_IN_ACTIVE_ATTEMPT]: {
    status: HttpStatus.CONFLICT,
    message: 'Đang có học viên làm bài có câu này, hãy chờ các bài làm nộp xong rồi sửa',
  },
  // Nhập câu hỏi từ tệp .zip
  [ErrorCode.QUESTION_IMPORT_INVALID_FILE]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Tệp nhập không hợp lệ, cần tệp .zip gồm questions.xlsx và thư mục media/',
  },
  [ErrorCode.QUESTION_IMPORT_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Phiên nhập tệp không tồn tại hoặc đã hết hạn, vui lòng tải tệp lên lại',
  },
  [ErrorCode.QUESTION_IMPORT_HAS_ERRORS]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Tệp còn dòng lỗi, hãy sửa rồi tải lên lại',
  },
  [ErrorCode.QUESTION_IMPORT_IN_PROGRESS]: {
    status: HttpStatus.CONFLICT,
    message: 'Tệp này đang được nhập, vui lòng chờ trong giây lát',
  },
  // Đề thi
  [ErrorCode.EXAM_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy đề thi',
  },
  [ErrorCode.EXAM_SECTION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy phần thi trong đề',
  },
  [ErrorCode.EXAM_QUESTION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy câu hỏi trong phần thi',
  },
  [ErrorCode.EXAM_PUBLISHED]: {
    status: HttpStatus.CONFLICT,
    message: 'Đề đang xuất bản, hãy gỡ xuất bản trước khi sửa nội dung hoặc xóa đề',
  },
  [ErrorCode.EXAM_SECTION_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Đề đã có phần thi cho Part này',
  },
  [ErrorCode.EXAM_QUESTION_DUPLICATE]: {
    status: HttpStatus.CONFLICT,
    message: 'Câu hỏi đã có trong đề',
  },
  [ErrorCode.EXAM_NOT_PUBLISHABLE]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Đề chưa đủ điều kiện xuất bản',
  },
  // Làm bài
  [ErrorCode.ATTEMPT_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy bài làm',
  },
  [ErrorCode.ATTEMPT_IN_PROGRESS]: {
    status: HttpStatus.CONFLICT,
    message: 'Bạn đang có một bài làm dở của đề này, hãy làm tiếp hoặc hủy bài đó trước',
  },
  [ErrorCode.ATTEMPT_LIMIT_REACHED]: {
    status: HttpStatus.CONFLICT,
    message: 'Bạn đã dùng hết số lượt làm đề này',
  },
  [ErrorCode.ATTEMPT_PART_PRACTICE_DISABLED]: {
    status: HttpStatus.CONFLICT,
    message: 'Đề này không cho luyện riêng từng Part',
  },
  [ErrorCode.ATTEMPT_NOT_IN_PROGRESS]: {
    status: HttpStatus.CONFLICT,
    message: 'Bài làm đã nộp hoặc đã hủy',
  },
  [ErrorCode.ATTEMPT_EXPIRED]: {
    status: HttpStatus.CONFLICT,
    message: 'Đã hết giờ làm bài',
  },
  [ErrorCode.ATTEMPT_QUESTION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Câu hỏi không thuộc bài làm này',
  },
  [ErrorCode.ATTEMPT_AUDIO_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Audio không thuộc bài làm này hoặc không giới hạn lượt nghe',
  },
  [ErrorCode.ATTEMPT_NOT_SUBMITTED]: {
    status: HttpStatus.CONFLICT,
    message: 'Bài làm chưa nộp nên chưa xem được đáp án',
  },
  [ErrorCode.VOICE_CONSENT_REQUIRED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Bạn cần đồng ý cho hệ thống ghi âm và xử lý giọng nói trước khi làm phần Speaking',
  },
  [ErrorCode.ATTEMPT_RECORDING_INVALID]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Không đọc được bài nói, vui lòng thử lại hoặc dùng trình duyệt khác',
  },
  [ErrorCode.ATTEMPT_RECORDING_TOO_LONG]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Bài nói dài hơn thời gian trả lời cho phép',
  },

  // Chấm Speaking/Writing
  [ErrorCode.ASSESSMENT_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy kết quả chấm của câu này',
  },
  [ErrorCode.ASSESSMENT_NOT_FAILED]: {
    status: HttpStatus.CONFLICT,
    message: 'Chỉ chấm lại được câu bị chấm lỗi',
  },
  [ErrorCode.ASSESSMENT_REGRADE_LIMIT]: {
    status: HttpStatus.CONFLICT,
    message: 'Câu này đã hết lượt chấm lại, vui lòng liên hệ giáo viên',
  },
  [ErrorCode.ASSESSMENT_RECORDING_MISSING]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy bài nói để chấm (có thể đã quá thời hạn lưu)',
  },
  [ErrorCode.ASSESSMENT_TEACHER_REVIEWED]: {
    status: HttpStatus.CONFLICT,
    message: 'Giáo viên đã chấm lại câu này',
  },
  [ErrorCode.ASSESSMENT_NOT_GRADED]: {
    status: HttpStatus.CONFLICT,
    message: 'Chỉ yêu cầu chấm lại được câu AI đã chấm xong',
  },
  [ErrorCode.ASSESSMENT_REVIEW_ALREADY_REQUESTED]: {
    status: HttpStatus.CONFLICT,
    message: 'Bạn đã gửi yêu cầu giáo viên chấm lại câu này',
  },
  [ErrorCode.ASSESSMENT_SCORE_OUT_OF_RANGE]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Điểm nằm ngoài thang điểm của dạng câu',
  },

  // AI
  [ErrorCode.AI_QUOTA_EXCEEDED]: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    message: 'Bạn đã dùng hết lượt AI hôm nay',
  },
  [ErrorCode.AI_UNAVAILABLE]: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'Trợ lý AI đang bận hoặc tạm hết lượt, vui lòng thử lại sau',
  },
  [ErrorCode.AI_EXPLANATION_NOT_SUPPORTED]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Chỉ giải thích bằng AI được câu trắc nghiệm (Listening, Reading)',
  },
  [ErrorCode.ANALYSIS_NOT_ENOUGH_DATA]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message:
      'Chưa đủ dữ liệu để phân tích: hãy làm thêm bài (ít nhất 20 câu trắc nghiệm hoặc 3 câu Speaking/Writing đã chấm trong 90 ngày)',
  },
  [ErrorCode.ANALYSIS_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy lượt phân tích',
  },
  [ErrorCode.PRACTICE_SET_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy bộ luyện tập',
  },
  [ErrorCode.PRACTICE_SET_IN_PROGRESS]: {
    status: HttpStatus.CONFLICT,
    message: 'Bạn đang có một bộ luyện tập chưa nộp, hãy làm tiếp hoặc bỏ bộ đó trước',
  },
  [ErrorCode.PRACTICE_SET_DAILY_LIMIT]: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    message: 'Bạn đã tạo đủ số bộ luyện tập hôm nay',
  },
  [ErrorCode.PRACTICE_SET_NOT_ENOUGH_QUESTIONS]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    message: 'Ngân hàng chưa đủ câu cho chủ đề này, hãy chọn thêm chủ đề',
  },

  // Thông báo
  [ErrorCode.NOTIFICATION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy thông báo',
  },
  [ErrorCode.TEACHER_APPLICATION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy hồ sơ giáo viên',
  },
  // Hai admin (hoặc hai tab) cùng xét một hồ sơ: chỉ lần đầu thành công
  [ErrorCode.TEACHER_APPLICATION_ALREADY_REVIEWED]: {
    status: HttpStatus.CONFLICT,
    message: 'Hồ sơ này đã được xét trước đó',
  },
  [ErrorCode.TEACHER_APPLICATION_EMAIL_UNVERIFIED]: {
    status: HttpStatus.CONFLICT,
    message: 'Giáo viên chưa xác minh email, chưa xét duyệt được hồ sơ',
  },
  // Gửi lại khi đang có hồ sơ chờ duyệt (bấm đúp, hai tab): chỉ lần đầu thành công
  [ErrorCode.TEACHER_APPLICATION_PENDING_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Bạn đã có hồ sơ đang chờ duyệt, vui lòng chờ kết quả',
  },
  [ErrorCode.TEACHER_APPLICATION_NOT_RESUBMITTABLE]: {
    status: HttpStatus.CONFLICT,
    message: 'Chỉ gửi lại được khi hồ sơ gần nhất bị từ chối',
  },
  [ErrorCode.KNOWLEDGE_NOTE_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy ghi chú',
  },

  // Trợ giảng AI
  [ErrorCode.CHAT_CONVERSATION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy hội thoại',
  },
  [ErrorCode.CHAT_MESSAGE_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy tin nhắn',
  },
  [ErrorCode.CHAT_LOCKED_BY_EXAM]: {
    status: HttpStatus.CONFLICT,
    message: 'Trợ giảng AI tạm khóa khi bạn đang thi, nộp bài xong sẽ dùng lại được',
  },
  [ErrorCode.CHAT_LOCKED_BY_PRACTICE]: {
    status: HttpStatus.CONFLICT,
    message: 'Câu này nằm trong bài bạn đang luyện, nộp bài xong mới hỏi được',
  },
  [ErrorCode.CHAT_REPLY_IN_PROGRESS]: {
    status: HttpStatus.CONFLICT,
    message: 'Trợ giảng đang trả lời, hãy chờ xong hoặc bấm dừng rồi gửi tiếp',
  },
  [ErrorCode.CHAT_MESSAGE_NOT_RETRYABLE]: {
    status: HttpStatus.CONFLICT,
    message: 'Chỉ thử lại được câu trả lời bị lỗi gần nhất',
  },
};

// Dùng cho HttpException có sẵn của Nest (route không tồn tại, JSON sai cú pháp, throttler...)
const STATUS_TO_CODE: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.CONFLICT]: ErrorCode.CONFLICT,
  [HttpStatus.GONE]: ErrorCode.GONE,
  [HttpStatus.PAYLOAD_TOO_LARGE]: ErrorCode.PAYLOAD_TOO_LARGE,
  [HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE]: ErrorCode.MEDIA_RANGE_NOT_SATISFIABLE,
  [HttpStatus.UNPROCESSABLE_ENTITY]: ErrorCode.UNPROCESSABLE_ENTITY,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.TOO_MANY_REQUESTS,
  [HttpStatus.SERVICE_UNAVAILABLE]: ErrorCode.SERVICE_UNAVAILABLE,
};

export function errorCodeFromStatus(status: number): ErrorCode {
  return (
    STATUS_TO_CODE[status] ??
    (status >= 500 ? ErrorCode.INTERNAL_SERVER_ERROR : ErrorCode.BAD_REQUEST)
  );
}

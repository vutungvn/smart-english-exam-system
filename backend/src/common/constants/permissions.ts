import { PermissionAction } from '../../generated/prisma/enums.js';
import { RoleCode } from './roles.js';

// Khớp cột permissions.module do seed tạo
export const PermissionModule = {
  // Giáo viên
  QUESTION: 'question',
  EXAM: 'exam',
  GRADING: 'grading',
  // Học viên
  ATTEMPT: 'attempt',
  RESULT: 'result',
  AI_EXPLANATION: 'ai-explanation',
  AI_ANALYSIS: 'ai-analysis',
  AI_PRACTICE: 'ai-practice',
  AI_CHAT: 'ai-chat',
  REGRADE: 'regrade',
  // Quản trị
  ROLE: 'role',
  USER: 'user',
  SETTING: 'setting',
  AUDIT_LOG: 'audit-log',
  SUBJECT: 'subject',
  STATISTIC: 'statistic',
  REPORT: 'report',
  KNOWLEDGE: 'knowledge',
} as const;

export type PermissionModule = (typeof PermissionModule)[keyof typeof PermissionModule];

/** Thứ tự cột trong ma trận */
export const PERMISSION_ACTIONS: PermissionAction[] = [
  PermissionAction.VIEW,
  PermissionAction.CREATE,
  PermissionAction.UPDATE,
  PermissionAction.DELETE,
];

export const PERMISSION_ACTION_LABELS: Record<PermissionAction, string> = {
  VIEW: 'Xem',
  CREATE: 'Thêm',
  UPDATE: 'Sửa',
  DELETE: 'Xóa',
};

export interface PermissionModuleDef {
  module: PermissionModule;
  /** Vai trò sở hữu: quyền chỉ cấp được cho vai trò này */
  role: RoleCode;
  label: string;
  description: string;
  /** Hành động có nghĩa với phân hệ, các ô còn lại trong ma trận hiện mờ */
  actions: PermissionAction[];
  /** Quyền quản trị cốt lõi (chỉ để hiển thị: ma trận Admin vốn cố định) */
  core?: boolean;
}

const { VIEW, CREATE, UPDATE, DELETE } = PermissionAction;

/**
 * Danh mục quyền, nguồn duy nhất cho seed, PermissionGuard, API ma trận quyền. Thêm phân hệ mới:
 * khai báo ở đây rồi chạy seed, quyền mới được cấp mặc định cho vai trò sở hữu
 */
export const PERMISSION_CATALOG: PermissionModuleDef[] = [
  {
    module: PermissionModule.QUESTION,
    role: RoleCode.TEACHER,
    label: 'Câu hỏi',
    description: 'Ngân hàng câu hỏi, nhóm câu hỏi, ảnh/audio, nhập từ Excel (Thêm)',
    actions: [VIEW, CREATE, UPDATE, DELETE],
  },
  {
    module: PermissionModule.EXAM,
    role: RoleCode.TEACHER,
    label: 'Đề thi',
    description: 'Soạn phần thi, thêm câu, tự điền câu, xuất bản/gỡ xuất bản (Sửa)',
    actions: [VIEW, CREATE, UPDATE, DELETE],
  },
  {
    module: PermissionModule.GRADING,
    role: RoleCode.TEACHER,
    label: 'Chấm bài Speaking/Writing',
    description: 'Xem bài cần chấm, chấm hoặc chấm lại điểm AI (Sửa)',
    actions: [VIEW, UPDATE],
  },
  {
    module: PermissionModule.ATTEMPT,
    role: RoleCode.STUDENT,
    label: 'Làm bài thi',
    description: 'Xem đề, bắt đầu lượt làm (Thêm), lưu câu trả lời, nộp hoặc hủy bài (Sửa)',
    actions: [VIEW, CREATE, UPDATE],
  },
  {
    module: PermissionModule.RESULT,
    role: RoleCode.STUDENT,
    label: 'Kết quả & tiến độ',
    description: 'Lịch sử làm bài, xem lại bài, biểu đồ tiến độ',
    actions: [VIEW],
  },
  {
    module: PermissionModule.AI_EXPLANATION,
    role: RoleCode.STUDENT,
    label: 'Giải thích bằng AI',
    description: 'Giải thích đáp án bằng AI khi xem lại bài',
    actions: [VIEW],
  },
  {
    module: PermissionModule.AI_ANALYSIS,
    role: RoleCode.STUDENT,
    label: 'Phân tích năng lực AI',
    description: 'Xem số liệu năng lực và kết quả phân tích, yêu cầu AI phân tích (Thêm)',
    actions: [VIEW, CREATE],
  },
  {
    module: PermissionModule.AI_PRACTICE,
    role: RoleCode.STUDENT,
    label: 'Bộ luyện tập AI',
    description:
      'Xem bộ luyện tập của mình, tạo bộ theo chủ đề yếu (Thêm), bỏ bộ đang làm dở (Xóa)',
    actions: [VIEW, CREATE, DELETE],
  },
  {
    module: PermissionModule.AI_CHAT,
    role: RoleCode.STUDENT,
    label: 'Trợ giảng AI',
    description: 'Xem hội thoại của mình, hỏi trợ giảng (Thêm), đổi tên (Sửa), xóa hội thoại',
    actions: [VIEW, CREATE, UPDATE, DELETE],
  },
  {
    module: PermissionModule.REGRADE,
    role: RoleCode.STUDENT,
    label: 'Yêu cầu chấm lại / phúc khảo',
    description: 'Yêu cầu AI chấm lại hoặc gửi giáo viên phúc khảo bài Speaking/Writing',
    actions: [CREATE],
  },
  {
    module: PermissionModule.ROLE,
    role: RoleCode.ADMIN,
    label: 'Phân quyền',
    description: 'Vai trò và ma trận quyền',
    actions: [VIEW, UPDATE],
    core: true,
  },
  {
    module: PermissionModule.USER,
    role: RoleCode.ADMIN,
    label: 'Người dùng',
    description: 'Danh sách người dùng, sửa hồ sơ, khóa/mở, duyệt giáo viên',
    actions: [VIEW, UPDATE],
    core: true,
  },
  {
    module: PermissionModule.SETTING,
    role: RoleCode.ADMIN,
    label: 'Cấu hình hệ thống',
    description: 'Bảng quy đổi điểm, hạn mức AI, thời hạn giữ ghi âm',
    actions: [VIEW, UPDATE],
    core: true,
  },
  {
    module: PermissionModule.AUDIT_LOG,
    role: RoleCode.ADMIN,
    label: 'Nhật ký kiểm toán',
    description: 'Xem và xuất nhật ký thao tác quản trị',
    actions: [VIEW],
    core: true,
  },
  {
    module: PermissionModule.SUBJECT,
    role: RoleCode.ADMIN,
    label: 'Chương trình thi & chủ đề',
    description: 'Chương trình thi và chủ đề của từng kỹ năng',
    actions: [VIEW, CREATE, UPDATE, DELETE],
  },
  {
    module: PermissionModule.STATISTIC,
    role: RoleCode.ADMIN,
    label: 'Thống kê tổng quan',
    description: 'Trang tổng quan và xu hướng của hệ thống',
    actions: [VIEW],
  },
  {
    module: PermissionModule.REPORT,
    role: RoleCode.ADMIN,
    label: 'Báo cáo',
    description: 'Báo cáo hoạt động học viên, sử dụng nội dung, nội dung AI và xuất CSV/Excel',
    actions: [VIEW],
  },
  {
    module: PermissionModule.KNOWLEDGE,
    role: RoleCode.ADMIN,
    label: 'Kho kiến thức',
    description: 'Ghi chú ngữ pháp, từ vựng, chiến lược làm bài mà chatbot dùng để trả lời',
    actions: [VIEW, CREATE, UPDATE, DELETE],
  },
];

/** Mã quyền lưu ở cột permissions.code, ví dụ question.view */
export function permissionCode(module: PermissionModule, action: PermissionAction): string {
  return `${module}.${action.toLowerCase()}`;
}

/** Mọi quyền trong danh mục, kèm vai trò sở hữu */
export const ALL_PERMISSIONS = PERMISSION_CATALOG.flatMap((def) =>
  def.actions.map((action) => ({
    code: permissionCode(def.module, action),
    module: def.module,
    action,
    role: def.role,
  })),
);

export type CatalogPermission = (typeof ALL_PERMISSIONS)[number];

const BY_CODE = new Map(ALL_PERMISSIONS.map((item) => [item.code, item]));

export function findPermission(code: string): CatalogPermission | undefined {
  return BY_CODE.get(code);
}

/** Mã quyền của một vai trò theo danh mục (ma trận mặc định khi seed) */
export function catalogCodesOf(role: RoleCode): string[] {
  return ALL_PERMISSIONS.filter((item) => item.role === role).map((item) => item.code);
}

/** Vai trò có ma trận cố định, admin không sửa được (chỉ có 1 admin, không tự khóa mình) */
export const FIXED_ROLES: readonly RoleCode[] = [RoleCode.ADMIN];

export function isFixedRole(role: string): boolean {
  return (FIXED_ROLES as readonly string[]).includes(role);
}

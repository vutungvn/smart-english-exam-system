export const adminRoles: Record<string, string> = {
  'Không tải được ma trận quyền': "Couldn't load the permission matrix",
  'Đã lưu quyền của {{name}}. Thao tác bị tắt bị chặn ngay; menu của người dùng cập nhật khi họ tải lại trang.':
    "Permissions for {{name}} saved. Actions you turned off are blocked right away; users' menus update when they reload the page.",
  'Ma trận quyền: {{name}}': 'Permission matrix: {{name}}',
  'Quản trị viên luôn có đủ quyền quản trị; ma trận này chỉ để xem.':
    'The administrator always has full admin rights; this matrix is view-only.',
  'Tích để cho phép. Bật Thêm, Sửa hoặc Xóa sẽ tự bật Xem; tắt Xem sẽ tắt cả phân hệ. Quyền chỉ áp dụng trên dữ liệu người dùng được phép (ví dụ giáo viên vẫn chỉ sửa câu hỏi của mình).':
    'Tick to allow. Turning on Add, Edit or Delete also turns on View; turning off View disables the whole module. Permissions only apply to data the user is allowed to access (for example, teachers can still only edit their own questions).',
  'Hệ thống chỉ có một quản trị viên. Khóa quyền của vai trò này để không ai tự khóa mình khỏi trang quản trị. Các phân hệ có nhãn “Cốt lõi” là quyền không bao giờ cấp cho vai trò khác.':
    "The system has a single administrator. This role's permissions are fixed so nobody can lock themselves out of the admin pages. Modules labelled “Core” are never granted to other roles.",
  'Ma trận quyền đã được sửa ở nơi khác. Tải bản mới nhất rồi sửa lại; thay đổi chưa lưu ở đây sẽ mất.':
    'The permission matrix was edited elsewhere. Load the latest version and edit again; unsaved changes here will be lost.',
  'Đang tải…': 'Loading…',
  'Phân hệ': 'Module',
  'Cốt lõi': 'Core',
  'Không áp dụng cho phân hệ này': "Doesn't apply to this module",
  'Chưa lưu: bật': 'Unsaved: turning on',
  ', tắt': ', turning off',
  quyền: 'permissions',
  'Chưa có thay đổi': 'No changes yet',
  'Hoàn tác': 'Undo',
  'Lưu quyền của {{name}}?': 'Save permissions for {{name}}?',
  'Áp dụng ngay cho {{userCount}} người dùng thuộc vai trò này.':
    'Applies right away to {{userCount}} user{{userCount, s}} with this role.',
  'Đang lưu…': 'Saving…',
  'Lưu và áp dụng': 'Save and apply',
  'Bạn đang tắt toàn bộ quyền của {{name}}. Người dùng thuộc vai trò này sẽ không dùng được chức năng nào ngoài hồ sơ cá nhân.':
    "You are turning off every permission of {{name}}. Users with this role won't be able to use anything except their profile.",
  Bật: 'Turn on',
  'Thao tác bị tắt bị chặn từ lượt bấm kế tiếp; menu, nút của người dùng cập nhật khi họ tải lại trang.':
    "Actions you turn off are blocked from the next click; users' menus and buttons update when they reload the page.",
  '{{title}} {{codesCount}} quyền': '{{title}} {{codesCount}} permission{{codesCount, s}}',
  Xem: 'View',
  Thêm: 'Add',
  Sửa: 'Edit',
  'Vai trò & quyền – Smart English Exam': 'Roles & permissions – Smart English Exam',
  'Vai trò & quyền': 'Roles & permissions',
  'Bật, tắt từng thao tác của Giáo viên và Học viên. Thay đổi có hiệu lực ngay, không cần đăng nhập lại.':
    'Turn individual actions on or off for Teachers and Students. Changes take effect right away, with no need to sign in again.',
  'Cố định': 'Fixed',
  '{{userCount}} người dùng': '{{userCount}} user{{userCount, s}}',
};

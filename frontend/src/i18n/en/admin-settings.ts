export const adminSettings: Record<string, string> = {
  'Xem trước {{label}}': 'Preview: {{label}}',
  'Đang sửa': 'Editing',
  'Mặc định': 'Default',
  'Biểu đồ quy đổi {{label}}: {{pointsCount}} mốc, từ {{minScore}} đến {{maxScore}} điểm':
    '{{label}} conversion chart: {{pointsCount}} points, from {{minScore}} to {{maxScore}}',
  '{{score}} điểm': '{{score}} points',
  'Điểm quy đổi': 'Converted score',
  'Thao tác': 'Actions',
  'mốc {{index}}': 'point {{index}}',
  'Chèn mốc sau {{position}}': 'Insert a point after {{position}}',
  'Tối đa {{max}} mốc': 'Up to {{max}} points',
  'Chèn mốc sau': 'Insert a point after',
  'Mốc đầu và mốc cuối cố định': 'The first and last points are fixed',
  'Mốc cố định': 'Fixed point',
  'Xóa {{position}}': 'Delete {{position}}',
  'Xóa mốc': 'Delete point',
  '{{fieldsCount}}/{{max}} mốc · điểm từ {{minScore}} đến {{maxScore}}, bước {{step}}':
    '{{fieldsCount}}/{{max}} points · scores from {{minScore}} to {{maxScore}}, step {{step}}',
  'Giảm số ngày giữ bản ghi âm?': 'Keep recordings for fewer days?',
  'Bản ghi đã nộp quá {{days}} ngày sẽ bị xóa khỏi hệ thống.':
    'Recordings submitted more than {{days}} day{{days, s}} ago will be deleted from the system.',
  'Quay lại': 'Go back',
  'Vẫn lưu': 'Save anyway',
  'Không đếm được số bản ghi bị ảnh hưởng.': "Couldn't count the affected recordings.",
  '{{total}} bản ghi âm sẽ bị xóa vĩnh viễn lúc 3 giờ sáng.':
    '{{total}} recording{{total, s}} will be permanently deleted at 3 AM.',
  'Không khôi phục lại được. Điểm, nội dung lời nói và nhận xét của bài làm vẫn giữ nguyên.':
    "This can't be undone. Scores, transcripts and feedback are kept.",
  'Bài nói là dữ liệu cá nhân nên chỉ giữ trong thời gian có hạn, quá hạn hệ thống tự xóa lúc 3 giờ sáng mỗi ngày.':
    'Spoken answers are personal data, so they are only kept for a limited time. Expired recordings are deleted automatically at 3 AM every day.',
  'Số ngày giữ bản ghi âm sau khi nộp bài': 'Days to keep recordings after submission',
  'Áp dụng cả cho bản ghi cũ. Học viên đã đồng ý lưu tối đa {{max}} ngày nên không đặt dài hơn được.':
    "Also applies to existing recordings. Students agreed to a maximum of {{max}} days, so it can't be longer.",
  'Khôi phục mặc định?': 'Restore defaults?',
  'Mọi tham số của nhóm "{{title}}" trở về giá trị mặc định của hệ thống.':
    'All settings in "{{title}}" go back to the system defaults.',
  'Để sau': 'Not now',
  'Đang khôi phục…': 'Restoring…',
  'Khôi phục': 'Restore',
  'Thay đổi có hiệu lực ngay và được ghi vào nhật ký kiểm toán.':
    'Changes take effect right away and are recorded in the audit log.',
  'Phần đang sửa chưa lưu cũng sẽ mất.': 'Unsaved edits will also be lost.',
  'Quy đổi điểm TOEIC': 'TOEIC score conversion',
  'Đổi kết quả làm bài ra thang điểm TOEIC. Giữa hai mốc, hệ thống tự nội suy rồi làm tròn theo bước điểm.':
    'Converts raw results to the TOEIC scale. Between two points, the system interpolates and rounds to the score step.',
  'Đây là': 'This is a',
  'bảng tham khảo': 'reference table',
  ', không phải bảng chính thức của ETS. Thay đổi chỉ áp dụng cho bài chấm sau khi lưu, điểm cũ giữ nguyên; bài Speaking, Writing được giáo viên chấm lại thì tính theo bảng mới.':
    ', not an official ETS table. Changes only apply to attempts graded after saving; old scores stay the same. Speaking and Writing answers re-graded by teachers use the new table.',
  'Có lỗi': 'Has errors',
  'Chưa lưu': 'Unsaved',
  'Đã tùy chỉnh': 'Customized',
  'Sửa gần nhất: {{fullName}} · {{updatedAt}}': 'Last edited: {{fullName}} · {{updatedAt}}',
  'Chưa có ai chỉnh sửa': 'Never edited',
  'Cấu hình đã được sửa ở nơi khác. Tải bản mới nhất rồi sửa lại; thay đổi chưa lưu ở đây sẽ mất.':
    'These settings were edited elsewhere. Load the latest version and edit again; unsaved changes here will be lost.',
  'Khôi phục mặc định': 'Restore defaults',
  'Hủy thay đổi': 'Discard changes',
  'Lưu cấu hình': 'Save settings',
  'Đã lưu cấu hình, có hiệu lực ngay.': 'Settings saved and now in effect.',
  'Đã khôi phục giá trị mặc định.': 'Defaults restored.',
  'Số câu đúng': 'Correct answers',
  '% điểm thô': '% raw score',
  'Từ {{min}} đến {{max}}': 'From {{min}} to {{max}}',
  'Cấu hình hệ thống – Smart English Exam': 'System settings – Smart English Exam',
  'Cấu hình hệ thống': 'System settings',
  'Chỉnh tham số vận hành. Lưu là có hiệu lực ngay và được ghi vào nhật ký kiểm toán.':
    'Adjust how the system runs. Changes take effect as soon as you save and are recorded in the audit log.',
  'Nhật ký thay đổi': 'Change history',
  'Không tải được dữ liệu': "Couldn't load the data",
  'Có thay đổi chưa lưu': 'Unsaved changes',
  'Thay đổi cấu hình chưa lưu sẽ mất.': 'Unsaved settings will be lost.',
  'Nhóm chưa lưu: {{value}}.': 'Unsaved groups: {{value}}.',
  'Nhập số nguyên': 'Enter a whole number',
  'Phải lớn hơn mốc trước': 'Must be greater than the previous point',
  'Không được thấp hơn mốc trước': "Can't be lower than the previous point",
};

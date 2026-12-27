export const adminSubjects: Record<string, string> = {
  'Đang xử lý…': 'Processing…',
  'Đang ẩn': 'Hidden',
  'Chương trình hệ thống: không ẩn, không xóa được': "System program: can't be hidden or deleted",
  'Hệ thống': 'System',
  'Tên dài từ 2 đến 150 ký tự': 'Name must be 2 to 150 characters',
  'Mã gồm 2–50 ký tự: chữ hoa, số, gạch dưới':
    'Code must be 2–50 characters: capital letters, digits, underscores',
  'Sửa chương trình thi': 'Edit test program',
  'Thêm chương trình thi': 'Add test program',
  'Mã và loại không đổi được sau khi tạo.': "The code and type can't be changed after creation.",
  'Mã dùng trong tệp nhập câu hỏi, không đổi được sau khi tạo.':
    "The code is used in question import files and can't be changed after creation.",
  'Thêm chương trình': 'Add program',
  'Đã thêm chương trình {{code}}': 'Added program {{code}}',
  'Ví dụ: IELTS_ACADEMIC': 'Example: IELTS_ACADEMIC',
  'Ví dụ: IELTS Academic': 'Example: IELTS Academic',
  'Chương trình loại IELTS tạo được nhưng chưa thêm chủ đề, soạn câu hỏi được (hệ thống mới hỗ trợ cấu trúc đề TOEIC).':
    "You can create IELTS programs, but can't add topics or write questions for them yet (the system currently only supports the TOEIC structure).",
  'Đã lưu chương trình {{code}}': 'Saved program {{code}}',
  'Dữ liệu đã được sửa ở nơi khác. Tải bản mới nhất rồi sửa lại; thay đổi chưa lưu ở đây sẽ mất.':
    'The data was edited elsewhere. Load the latest version and edit again; unsaved changes here will be lost.',
  'Đã {{value}} chương trình {{code}}': 'Program {{code}} is now {{value}}',
  ẩn: 'hidden',
  'hiện lại': 'visible again',
  'Chương trình vừa được sửa ở nơi khác. Đóng hộp thoại rồi thử lại.':
    'This program was just edited elsewhere. Close this dialog and try again.',
  'Ẩn chương trình thi?': 'Hide this test program?',
  'Dùng lại chương trình thi?': 'Use this test program again?',
  'Ẩn chương trình': 'Hide program',
  'Dùng lại': 'Use again',
  'Không còn trong danh sách chương trình thi của học viên, khách.':
    'It disappears from the test program list for students and guests.',
  'Giáo viên không chọn được khi tạo đề, soạn câu hỏi, nhập tệp.':
    "Teachers can't select it when creating tests, writing questions or importing files.",
  'Đề thi, câu hỏi đã có giữ nguyên; dùng lại được bất cứ lúc nào.':
    'Existing tests and questions are kept; you can bring it back at any time.',
  'Chương trình hiện lại cho học viên và giáo viên chọn được.':
    'The program becomes visible to students again and teachers can select it.',
  'Đã xóa chương trình {{code}}': 'Deleted program {{code}}',
  'Xóa chương trình thi?': 'Delete this test program?',
  'Không xóa được chương trình': "This program can't be deleted",
  'Xóa vĩnh viễn': 'Delete permanently',
  'TOEIC là chương trình hệ thống: giao diện giáo viên và tệp nhập câu hỏi đang dùng nên không xóa được.':
    "TOEIC is a system program: the teacher pages and question import files rely on it, so it can't be deleted.",
  'Chương trình đang có {{examCount}} đề thi, {{questionCount}} câu hỏi. Hãy':
    'This program has {{examCount}} test{{examCount, s}} and {{questionCount}} question{{questionCount, s}}. Make it',
  'chương trình thay vì xóa.': 'instead of deleting it.',
  '{{topicCount}} chủ đề của chương trình cũng bị xóa theo. Không khôi phục lại được.':
    "Its {{topicCount}} topic{{topicCount, s}} will be deleted too. This can't be undone.",
  'Mô tả tối đa 500 ký tự': 'Description can be up to 500 characters',
  'Chọn ít nhất 1 Part': 'Choose at least 1 Part',
  'Sửa chủ đề': 'Edit topic',
  'Thêm chủ đề': 'Add topic',
  'Chủ đề phân loại câu hỏi và là đơn vị thống kê điểm mạnh, điểm yếu của học viên.':
    "Topics classify questions and are used to work out students' strengths and weaknesses.",
  'Đã lưu chủ đề "{{name}}"': 'Saved topic "{{name}}"',
  'Đã thêm chủ đề "{{name}}"': 'Added topic "{{name}}"',
  'Chủ đề vừa được sửa ở nơi khác. Đóng hộp thoại rồi mở lại để sửa trên bản mới nhất.':
    'This topic was just edited elsewhere. Close this dialog and reopen it to edit the latest version.',
  'Chủ đề đang có': 'This topic has',
  'câu hỏi,': 'questions,',
  'nhóm câu: không đổi được kỹ năng, không bỏ được Part còn câu hỏi dùng.':
    "question groups: you can't change its skill or remove Parts that still have questions.",
  'Tên chủ đề': 'Topic name',
  'Ví dụ: P5/P6 – Câu điều kiện': 'Example: P5/P6 – Conditionals',
  'Tệp nhập câu hỏi ghi chủ đề bằng tên: các tệp đã soạn theo tên cũ sẽ báo lỗi khi nhập.':
    'Question import files refer to topics by name: files prepared with the old name will fail to import.',
  'Chủ đề đang có câu hỏi, không đổi được kỹ năng':
    "This topic has questions, so its skill can't be changed",
  'Part dùng được': 'Applicable Parts',
  'Không bắt buộc: dạng câu, kiến thức chủ đề này bao quát':
    'Optional: the question types and knowledge this topic covers',
  'Đã xóa chủ đề "{{name}}"': 'Deleted topic "{{name}}"',
  'Không xóa được chủ đề': "This topic can't be deleted",
  'Xóa chủ đề?': 'Delete topic?',
  'Xóa chủ đề': 'Delete topic',
  'Chủ đề đang có {{questionCount}} câu hỏi, {{groupCount}} nhóm câu. Chuyển các câu sang chủ đề khác trước khi xóa.':
    'This topic has {{questionCount}} question{{questionCount, s}} and {{groupCount}} question group{{groupCount, s}}. Move them to another topic before deleting.',
  'Không khôi phục lại được. Nếu chủ đề còn câu hỏi đã xóa trong ngân hàng, hệ thống vẫn chặn xóa.':
    "This can't be undone. If the topic still has deleted questions in the bank, the system will block the deletion.",
  'Không tìm thấy chương trình thi': 'Test program not found',
  'Chương trình đã bị xóa hoặc đường dẫn không đúng.':
    'The program has been deleted or the link is incorrect.',
  '{{code}} – Chương trình thi – Smart English Exam':
    '{{code}} – Test program – Smart English Exam',
  'Danh sách chương trình thi': 'Test program list',
  'Sửa tên': 'Rename',
  'Chủ đề': 'Topic',
  'Lọc theo kỹ năng': 'Filter by skill',
  'Chưa thêm chủ đề được': "Topics can't be added yet",
  'Hệ thống mới hỗ trợ cấu trúc đề TOEIC, chương trình IELTS chưa có chủ đề và câu hỏi.':
    'The system currently only supports the TOEIC structure, so IELTS programs have no topics or questions.',
  'Chưa có chủ đề {{label}}': 'No {{label}} topics yet',
  'Chưa có chủ đề': 'No topics yet',
  'Thêm chủ đề để giáo viên phân loại câu hỏi.': 'Add topics so teachers can classify questions.',
  'câu hỏi ·': 'questions ·',
  nhóm: 'groups',
  'Sửa chủ đề {{name}}': 'Edit topic {{name}}',
  'Xóa chủ đề {{name}}': 'Delete topic {{name}}',
  'Chương trình thi & chủ đề – Smart English Exam': 'Test programs & topics – Smart English Exam',
  'Chương trình thi & chủ đề': 'Test programs & topics',
  'Chương trình thi (TOEIC, IELTS…) và chủ đề dùng để phân loại câu hỏi, thống kê điểm yếu.':
    'Test programs (TOEIC, IELTS…) and the topics used to classify questions and identify weaknesses.',
  'chương trình': 'programs',
  'Chưa có chương trình thi': 'No test programs yet',
  'Thêm chương trình đầu tiên để giáo viên soạn câu hỏi, đề thi.':
    'Add the first program so teachers can write questions and tests.',
  'Thao tác với {{code}}': 'Actions for {{code}}',
  'Xem chủ đề': 'View topics',
  'Xóa chương trình': 'Delete program',
};

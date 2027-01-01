export const questionBank: Record<string, string> = {
  'giải thích, câu trả lời mẫu, chủ đề, độ khó, trạng thái':
    'the explanation, sample answer, topic, difficulty and status',
  '{{value}}chủ đề, trạng thái': 'the {{value}}topic and status',
  'lời thoại,': 'transcript,',
  '{{noun}} đang nằm trong đề đã xuất bản {{exams}}.':
    'This content is in a published test: {{exams}}.',
  'Đang có học viên làm đề {{exams}} có {{value}} này.':
    'Students are currently taking {{exams}}, which contains this content.',
  'Để bài làm của học viên không bị đổi giữa chừng, chỉ sửa được {{editable}}; các ô mờ bị khóa.':
    "To avoid changing students' attempts midway, you can only edit {{editable}}; greyed-out fields are locked.",
  'Muốn sửa nội dung: gỡ xuất bản đề, chờ các bài đang làm nộp xong rồi sửa.':
    'To edit the content: unpublish the test and wait until attempts in progress have been submitted.',
  'Các bài này tự nộp khi hết giờ; sau đó sửa được bình thường.':
    'Those attempts are submitted automatically when time runs out; you can edit normally after that.',
  'Bạn chỉ xóa được nhóm do mình tạo': 'You can only delete groups you created',
  'Xóa nhóm và {{total}} câu trong nhóm?':
    'Delete the group and its {{total}} question{{total, s}}?',
  'Xóa nhóm câu?': 'Delete question group?',
  'Nhóm và toàn bộ câu hỏi trong nhóm sẽ không còn trong ngân hàng. Không xóa được nếu có câu đang nằm trong đề đã xuất bản.':
    "The group and all its questions will be removed from the bank. This isn't possible if any question is in a published test.",
  'Nhóm sẽ không còn trong danh sách và không chọn được khi soạn câu hỏi.':
    "The group will be removed from the list and can't be selected when writing questions.",
  'Xóa nhóm và {{total}} câu': 'Delete group and {{total}} question{{total, s}}',
  'Xóa nhóm': 'Delete group',
  'Bạn chỉ xóa được câu hỏi do mình tạo': 'You can only delete questions you created',
  'Xóa câu hỏi?': 'Delete question?',
  'Câu hỏi sẽ không còn hiện trong ngân hàng và không chọn được khi tạo đề mới. Đề thi đã dùng câu này vẫn giữ nguyên.':
    "The question will no longer appear in the bank or be available for new tests. Tests that already use it aren't affected.",
  'Xóa câu hỏi': 'Delete question',
  'Nhóm của giáo viên khác': "Another teacher's group",
  'Chọn nhóm {{name}}': 'Select group {{name}}',
  'Chưa có câu hỏi': 'No questions yet',
  'Có audio': 'Has audio',
  'Chưa có audio': 'No audio',
  'Sửa nhóm': 'Edit group',
  'Thêm câu vào nhóm': 'Add questions to group',
  'Kèm {{questionCount}} câu trong nhóm':
    'With {{questionCount}} question{{questionCount, s}} in the group',
  Nam: 'Man',
  Nữ: 'Woman',
  'Mới cập nhật': 'Recently updated',
  'Lâu chưa cập nhật': 'Least recently updated',
  'Theo Part tăng dần': 'Part, ascending',
  'Theo Part giảm dần': 'Part, descending',
  'Bộ lọc câu hỏi': 'Question filters',
  'Tất cả chủ đề': 'All topics',
  'Mọi trạng thái': 'All statuses',
  'Tìm theo nội dung câu hỏi': 'Search question content',
  'Câu của tôi': 'My questions',
  'Đang lọc:': 'Filtering by:',
  'Bỏ lọc {{label}}': 'Remove filter {{label}}',
  'Trang này không có câu do bạn tạo': 'None of the questions on this page are yours',
  'Chọn tất cả câu của bạn trong trang': 'Select all your questions on this page',
  'Kỹ năng · Part': 'Skill · Part',
  'Người tạo': 'Created by',
  'Câu của giáo viên khác': "Another teacher's question",
  'Chọn câu {{code}}': 'Select question {{code}}',
  'Nhóm · câu': 'Group · question',
  'Xem & sửa': 'View & edit',
  'Chọn kỹ năng và Part trước để biết cần nhập gì…':
    'Choose a skill and Part first to see what to enter…',
  'Ví dụ: Look at the picture and choose the statement that best describes it.':
    'Example: Look at the picture and choose the statement that best describes it.',
  'Ví dụ: The manager asked ___ to finish the report by Friday.':
    'Example: The manager asked ___ to finish the report by Friday.',
  'Đoạn văn học viên đọc to…': 'The passage students read aloud…',
  'Đề bài học viên cần viết…': 'The writing prompt for students…',
  'Nội dung câu hỏi…': 'Question content…',
  'Đoạn văn cần đọc': 'Passage to read',
  'Nội dung câu hỏi': 'Question content',
  'Đề thật không in câu hỏi cho Part này; nội dung được điền sẵn làm nhãn để phân biệt các câu, bạn sửa được.':
    "The real test doesn't print a question for this Part; the content is pre-filled as a label to tell questions apart, and you can edit it.",
  'Số trong [ ] tự đổi theo Thứ tự trong nhóm, khớp dấu [n] ___ trong đoạn văn của nhóm.':
    "The number in [ ] follows the Order in group and matches the [n] ___ mark in the group's passage.",
  'Phương án': 'Options',
  'Chọn ô tròn bên trái để đặt đáp án đúng':
    'Click the circle on the left to set the correct answer',
  'Đặt {{label}} là đáp án đúng': 'Set {{label}} as the correct answer',
  'Đáp án đúng là {{label}}': '{{label}} is the correct answer',
  'Nội dung phương án {{label}}': 'Content of option {{label}}',
  'Câu trả lời mẫu': 'Sample answer',
  'Câu trả lời đạt điểm cao; học viên xem khi xem lại bài, AI dùng làm mốc khi chấm':
    'A high-scoring answer; students see it in the review and the AI uses it as a benchmark when grading',
  'Thời gian chuẩn bị (giây)': 'Preparation time (seconds)',
  'Thời gian trả lời (giây)': 'Answer time (seconds)',
  'Đã điền sẵn theo chuẩn TOEIC của Part {{part}} (':
    'Pre-filled with the TOEIC standard for Part {{part}} (',
  's chuẩn bị,': 's to prepare,',
  's trả lời).': 's to answer).',
  'Writing tính giờ theo cả phần thi khi tạo đề, không đặt thời gian cho từng câu.':
    'Writing is timed for the whole section when you create a test, not per question.',
  'Trả lời nói': 'Spoken answer',
  'Trả lời viết': 'Written answer',
  'Đơn lẻ': 'Single',
  'Chọn kỹ năng để xem các Part.': 'Choose a skill to see its Parts.',
  'Chọn Part trước': 'Choose a Part first',
  'Đang tải chủ đề…': 'Loading topics…',
  'Chọn chủ đề': 'Choose a topic',
  'Câu trắc nghiệm {{optionCount}} phương án ({{value}}), đúng một đáp án.':
    'Multiple choice with {{optionCount}} options ({{value}}), one correct answer.',
  'Học viên ghi âm câu trả lời; AI chấm dựa trên câu trả lời mẫu.':
    'Students record their answer; the AI grades it against the sample answer.',
  'Học viên viết câu trả lời; AI chấm dựa trên câu trả lời mẫu.':
    'Students write their answer; the AI grades it against the sample answer.',
  'Câu thuộc một nhóm câu ({{value}}).': 'Belongs to a question group ({{value}}).',
  'dùng chung lời thoại': 'shared transcript',
  'dùng chung đoạn văn': 'shared passage',
  '{{name}}{{value}} ({{questionCount}} câu)': '{{name}}{{value}} ({{questionCount}} questions)',
  'lời thoại': 'a transcript',
  'đoạn văn': 'a passage',
  'Đang tải nhóm…': 'Loading groups…',
  'Chọn nhóm câu': 'Choose a question group',
  'Chưa có nhóm phù hợp': 'No matching groups',
  'Nhóm của tác giả câu hỏi': "Group of the question's author",
  'Thứ tự trong nhóm': 'Order in group',
  'Vị trí đã có câu: {{usedOrders}}.': 'Positions already taken: {{usedOrders}}.',
  'Nhóm chưa có câu nào.': 'This group has no questions yet.',
  'Vị trí trống đầu tiên: {{suggestedOrder}}.': 'First free position: {{suggestedOrder}}.',
  'Nhóm đã dùng hết {{maxOrder}} vị trí.': 'All {{maxOrder}} positions in this group are taken.',
  'Xem nội dung nhóm': 'View group content',
  'Không tải được danh sách nhóm, vui lòng tải lại trang.':
    "Couldn't load the groups, please reload the page.",
  'Bạn chưa có nhóm câu nào cho Part {{part}}. Mỗi nhóm chứa {{contentName}} dùng chung cho các câu hỏi.':
    'You have no question groups for Part {{part}}. Each group holds {{contentName}} shared by its questions.',
  'Tạo nhóm câu': 'Create question group',
  'Vì sao đáp án đúng, vì sao các phương án khác sai (học viên xem sau khi nộp bài)':
    'Why the correct answer is right and the others are wrong (students see it after submitting)',
  'Dàn ý, từ vựng, cấu trúc nên dùng (học viên xem sau khi nộp bài)':
    'Outline, vocabulary and structures to use (students see it after submitting)',
  'Nhóm Part {{part}} không dùng âm thanh hay hình ảnh.':
    "Part {{part}} groups don't use audio or images.",
  'nhóm câu': 'question group',
  'Âm thanh phải khớp đúng lời thoại; nhóm thiếu âm thanh vẫn lưu được nhưng đề thi sẽ cảnh báo khi xuất bản. Hình ảnh chỉ cần khi có câu hỏi về biểu đồ, bảng.':
    'The audio must match the transcript. A group without audio can still be saved, but the test will show a warning when published. An image is only needed for questions about a graphic or table.',
  '{{value}}Soạn nhiều nhóm có tệp cùng lúc thì dùng':
    '{{value}}To write many groups with files at once, use',
  'Tệp được lưu ngay khi tải lên, không cần bấm Lưu thay đổi.':
    "Files are saved as soon as they're uploaded, no need to click Save changes.",
  'Tệp được tải lên ngay sau khi tạo nhóm.': 'Files are uploaded right after the group is created.',
  'nhập câu hỏi từ tệp .zip': 'question import from a .zip file',
  'Bức tranh': 'Picture',
  'Hình ảnh đề bài': 'Prompt image',
  'Âm thanh đọc câu hỏi': 'Question audio',
  'âm thanh': 'audio',
  'hình ảnh': 'image',
  'Part {{part}} không dùng âm thanh hay hình ảnh.': "Part {{part}} doesn't use audio or images.",
  'Bạn vừa đổi kỹ năng/Part. Lưu thay đổi trước rồi mới tải tệp cho Part mới.':
    'You just changed the skill/Part. Save your changes before uploading files for the new Part.',
  '{{value}} dùng chung cho cả nhóm (Part {{part}}) được tải lên ở nhóm câu (form tạo/sửa nhóm hoặc trang chi tiết nhóm).':
    '{{value}} shared by the whole group (Part {{part}}): upload it on the question group (the group form or group details page).',
  'Mở nhóm câu': 'Open question group',
  '{{value}}Soạn nhiều câu có tệp cùng lúc thì dùng':
    '{{value}}To write many questions with files at once, use',
  'Tệp được tải lên ngay sau khi lưu câu hỏi.':
    'Files are uploaded right after the question is saved.',
  'Học viên sẽ thấy': 'What students will see',
  'Chưa chọn kỹ năng và Part': 'No skill and Part selected',
  'Nội dung câu hỏi sẽ hiện ở đây': 'Question content will appear here',
  'Ô nhập câu trả lời của học viên': "Student's answer box",
  'Chọn kỹ năng và Part': 'Choose a skill and Part',
  'Nhập nội dung câu hỏi': 'Enter the question content',
  'Đủ {{total}} phương án ({{value}})': 'All {{total}} options ({{value}})',
  'Chọn 1 đáp án đúng': 'Choose 1 correct answer',
  'Có câu trả lời mẫu': 'Has a sample answer',
  'Thời gian chuẩn bị và trả lời': 'Preparation and answer times',
  'Chọn nhóm câu và thứ tự': 'Choose a question group and order',
  'Kiểm tra trước khi lưu': 'Check before saving',
  'Chọn kỹ năng': 'Choose a skill',
  'Chọn Part': 'Choose a Part',
  'Nhập lời thoại': 'Enter the transcript',
  'Nhập đoạn văn hoặc bảng thông tin': 'Enter the passage or information table',
  'Tối đa {{groupContentMax}} ký tự': 'Up to {{groupContentMax}} characters',
  'Nội dung câu hỏi tối đa {{contentMax}} ký tự':
    'Question content can be up to {{contentMax}} characters',
  'Tối đa {{explanationMax}} ký tự': 'Up to {{explanationMax}} characters',
  'Nhập phương án {{label}}': 'Enter option {{label}}',
  'Tối đa {{optionMax}} ký tự': 'Up to {{optionMax}} characters',
  'Chọn đáp án đúng': 'Choose the correct answer',
  'Nhập câu trả lời mẫu': 'Enter a sample answer',
  'Tối đa {{sampleAnswerMax}} ký tự': 'Up to {{sampleAnswerMax}} characters',
  'Thời gian chuẩn bị': 'Preparation time',
  'Thời gian trả lời': 'Answer time',
  'Nhập {{name}}': 'Enter the {{name}}',
  '{{name}} phải là số nguyên': '{{name}} must be a whole number',
  '{{name}} từ {{min}} đến {{max}}': '{{name}} must be from {{min}} to {{max}}',
  'Ngân hàng câu hỏi – Smart English Exam': 'Question bank – Smart English Exam',
  'Soạn và quản lý câu hỏi TOEIC 4 kỹ năng dùng để tạo đề thi.':
    'Write and manage TOEIC questions for all 4 skills, used to build tests.',
  'Tạo câu hỏi': 'Create question',
  'Danh sách câu hỏi': 'Question list',
  'Không có câu hỏi phù hợp': 'No matching questions',
  'Ngân hàng chưa có câu hỏi': 'The bank has no questions yet',
  'Tạo câu hỏi đầu tiên để bắt đầu xây dựng đề thi TOEIC.':
    'Create your first question to start building TOEIC tests.',
  'Câu bị xóa không còn trong ngân hàng. Câu đang nằm trong đề đã xuất bản sẽ được bỏ qua; đề nháp có chứa câu bị xóa sẽ báo lỗi ở màn soạn đề cho tới khi bạn gỡ câu đó.':
    'Deleted questions are removed from the bank. Questions in published tests will be skipped; draft tests containing a deleted question will show an error in the test builder until you remove it.',
  'Đã xóa câu hỏi': 'Question deleted',
  'Không tìm thấy câu hỏi': 'Question not found',
  'Câu hỏi không tồn tại hoặc đã bị xóa.': "The question doesn't exist or has been deleted.",
  'Về ngân hàng câu hỏi': 'Back to question bank',
  'Đã tạo câu hỏi nhưng chưa tải được tệp ({{mediaError}}). Hãy tải lại ở mục "Âm thanh & hình ảnh".':
    'The question was created but some files weren\'t uploaded ({{mediaError}}). Upload them again under "Audio & images".',
  'Bạn chỉ sửa được câu hỏi do mình tạo': 'You can only edit questions you created',
  'Câu hỏi đã bị xóa, không lưu được': "This question has been deleted and can't be saved",
  'Đã lưu tệp': 'File saved',
  'Đã lưu thay đổi': 'Changes saved',
  'Đã tạo câu hỏi mới': 'Question created',
  'Đã tạo câu hỏi, mời soạn câu tiếp theo': 'Question created; write the next one',
  'Chi tiết câu hỏi': 'Question details',
  'Sửa câu hỏi': 'Edit question',
  '{{value}} tạo · Cập nhật {{updatedAt}}': 'Created by {{value}} · Updated {{updatedAt}}',
  'Chọn kỹ năng và Part trước, form sẽ đổi theo đúng dạng câu TOEIC.':
    'Choose a skill and Part first; the form adapts to that TOEIC question type.',
  'Câu hỏi của {{fullName}}. Bạn xem và dùng được khi tạo đề, nhưng chỉ tác giả mới sửa hoặc xóa được.':
    'This question belongs to {{fullName}}. You can view it and use it in tests, but only the author can edit or delete it.',
  'Câu hỏi vừa được cập nhật ở nơi khác (tab hoặc thiết bị khác). Tải bản mới nhất rồi sửa lại; thay đổi chưa lưu ở đây sẽ mất.':
    'This question was just updated elsewhere (another tab or device). Load the latest version and edit again; unsaved changes here will be lost.',
  'Phân loại': 'Classification',
  'Kỹ năng, Part quyết định dạng câu và các trường cần nhập.':
    'The skill and Part determine the question type and the fields to fill in.',
  'Nội dung & đáp án': 'Content & answers',
  'Part {{part}} gồm nhiều câu dùng chung {{value}}.':
    'Part {{part}} has several questions sharing {{value}}.',
  'một đoạn hội thoại/bài nói': 'a conversation/talk',
  'một đoạn văn': 'a passage',
  'Giải thích': 'Explanation',
  'Không bắt buộc.': 'Optional.',
  'Âm thanh & hình ảnh': 'Audio & images',
  'Chế độ chỉ xem': 'View only',
  'Lưu & tạo tiếp': 'Save & create another',
  'Lưu câu hỏi': 'Save question',
  'Không tìm thấy nhóm câu': 'Question group not found',
  'Nhóm không tồn tại hoặc đã bị xóa.': "The group doesn't exist or has been deleted.",
  'Về danh sách nhóm': 'Back to groups',
  'Chủ đề:': 'Topic:',
  'Nhóm của {{fullName}}. Bạn xem được, nhưng chỉ tác giả mới sửa, thêm câu hoặc xóa được.':
    'This group belongs to {{fullName}}. You can view it, but only the author can edit it, add questions or delete it.',
  'Chưa tải được tệp ({{mediaError}}). Hãy tải lại ở khung "Nội dung dùng chung".':
    'Some files weren\'t uploaded ({{mediaError}}). Upload them again under "Shared content".',
  'Câu hỏi trong nhóm': 'Questions in this group',
  'Nhóm chưa có câu hỏi': 'This group has no questions yet',
  'Part {{part}} thường có {{size}} mỗi nhóm. Thêm câu hỏi dùng chung nội dung bên trái.':
    'Part {{part}} usually has {{size}} per group. Add questions that share the content on the left.',
  'Thêm câu hỏi dùng chung nội dung bên trái.': 'Add questions that share the content on the left.',
  'Đã xóa nhóm câu': 'Question group deleted',
  'Đã xóa câu hỏi khỏi nhóm': 'Question deleted from the group',
  'Thông tin cho học viên': 'Information for students',
  'Đoạn văn': 'Passage',
  'Học viên chỉ thấy lời thoại ở màn xem lại, không thấy khi đang làm bài.':
    'Students only see the transcript in the review, not while taking the test.',
  'Theo định dạng TOEIC, mỗi nhóm Part {{part}} có {{size}} hỏi.':
    'In the TOEIC format, each Part {{part}} group has {{size}}.',
  '{{total}} câu': '{{total}} question{{total, s}}',
  'Chuẩn TOEIC: {{size}} mỗi nhóm': 'TOEIC standard: {{size}} per group',
  '{{total}}/{{target}} câu': '{{total}}/{{target}} questions',
  'Sửa câu {{orderInGroup}}': 'Edit question {{orderInGroup}}',
  'Xóa câu {{orderInGroup}}': 'Delete question {{orderInGroup}}',
  'Đã lưu nhóm câu': 'Question group saved',
  'Đã tạo nhóm câu, thêm câu hỏi cho nhóm ngay bên dưới':
    'Question group created; add its questions below',
  'Bạn chỉ sửa được nhóm do mình tạo': 'You can only edit groups you created',
  'Sửa nhóm câu': 'Edit question group',
  'Sửa chủ đề, trạng thái và nội dung dùng chung. Các câu trong nhóm giữ nguyên.':
    'Edit the topic, status and shared content. The questions in the group stay the same.',
  'Tạo nội dung dùng chung trước, sau đó thêm các câu hỏi vào nhóm.':
    'Create the shared content first, then add questions to the group.',
  'Nhóm vừa được cập nhật ở nơi khác. Tải bản mới nhất rồi sửa lại; thay đổi chưa lưu ở đây sẽ mất.':
    'This group was just updated elsewhere. Load the latest version and edit again; unsaved changes here will be lost.',
  'Chỉ các Part có nhiều câu dùng chung nội dung mới cần tạo nhóm.':
    'Groups are only needed for Parts where several questions share content.',
  'Lời thoại': 'Transcript',
  'Tạo nhóm': 'Create group',
  'Không đổi được kỹ năng và Part sau khi tạo nhóm (các câu trong nhóm phụ thuộc vào Part).':
    "The skill and Part can't be changed after the group is created (its questions depend on the Part).",
  '{{size}}/nhóm': '{{size}}/group',
  'Dùng chung lời thoại + âm thanh': 'Shared transcript + audio',
  'Dùng chung bảng thông tin': 'Shared information table',
  'Dùng chung đoạn văn': 'Shared passage',
  'Chọn kỹ năng và Part trước…': 'Choose a skill and Part first…',
  'Dán email, thông báo, quảng cáo, bài báo… mà các câu hỏi sẽ hỏi về.':
    'Paste the email, notice, advertisement, article… that the questions will ask about.',
  'Nội dung sẽ hiện ở đây': 'Content will appear here',
  'Mỗi lượt thoại một dòng, bắt đầu bằng M: (nam) hoặc W: (nữ); nhiều người cùng giới thì ghi M1:, M2:.':
    'One line per turn, starting with M: (man) or W: (woman); for several speakers of the same gender use M1:, M2:.',
  'Bài nói một người: ghi liền đoạn, không cần M:/W:.':
    'For a single speaker, write a continuous passage without M:/W:.',
  'Âm thanh phải khớp đúng lời thoại.': 'The audio must match the transcript.',
  'Lịch trình, thông báo, bảng biểu… học viên đọc để trả lời câu hỏi.':
    'The schedule, notice or table… students read to answer the questions.',
  'Giữ xuống dòng để bảng dễ đọc.': 'Keep line breaks so the table stays readable.',
  'Đánh dấu chỗ trống theo thứ tự câu trong nhóm: [1] ___, [2] ___, [3] ___, [4] ___. Không dùng số câu của đề (131, 132…) vì mỗi đề đánh số khác nhau.':
    "Number the blanks by the questions' order in the group: [1] ___, [2] ___, [3] ___, [4] ___. Don't use the test's question numbers (131, 132…), because each test numbers them differently.",
  'Câu hỏi có Thứ tự trong nhóm là n sẽ điền vào chỗ trống [n]; form câu hỏi tự ghi nhãn "Chỗ trống [n]".':
    'A question whose Order in group is n fills blank [n]; the question form writes the label "Blank [n]" for you.',
  'Khi học viên làm bài, [n] tự hiện thành số câu của đề (ví dụ [1] → 131) để khớp với số câu hỏi.':
    "When students take the test, [n] becomes the test's question number (for example [1] → 131) to match.",
  'Thường có 1 chỗ trống điền cả câu: 4 phương án là 4 câu hoàn chỉnh.':
    'There is usually 1 blank for a whole sentence: its 4 options are complete sentences.',
  'Có thể gồm một hoặc nhiều văn bản (email + hóa đơn…), ghi rõ tiêu đề từng phần.':
    'Can contain one or more texts (email + invoice…); give each a clear title.',
  'Câu hỏi nên theo thứ tự thông tin xuất hiện trong đoạn văn.':
    'Questions should follow the order of information in the passage.',
  'Gợi ý Part {{part}}': 'Tips for Part {{part}}',
  'Mỗi nhóm có {{size}} hỏi theo định dạng TOEIC.': 'Each group has {{size}} in the TOEIC format.',
  'và {{deletedQuestions}} câu hỏi trong nhóm':
    'and {{deletedQuestions}} question{{deletedQuestions, s}} in them',
  'Nhóm câu hỏi – Smart English Exam': 'Question groups – Smart English Exam',
  'Đoạn hội thoại, bài nói, đoạn văn dùng chung cho nhiều câu hỏi (Listening Part 3–4, Reading Part 6–7, Speaking Part 4).':
    'Conversations, talks and passages shared by several questions (Listening Part 3–4, Reading Part 6–7, Speaking Part 4).',
  'Danh sách nhóm câu hỏi': 'Question group list',
  'Tổng {{total}} nhóm': '{{total}} group{{total, s}} in total',
  'Chưa có nhóm câu nào': 'No question groups yet',
  'Tạo nhóm cho đoạn hội thoại, bài nói hoặc đoạn văn, rồi thêm các câu hỏi dùng chung nội dung đó.':
    'Create a group for a conversation, talk or passage, then add the questions that share it.',
  'Chọn tất cả nhóm của bạn trong trang': 'Select all your groups on this page',
  'Chọn tất cả nhóm của bạn trong trang ({{myIdsCount}})':
    'Select all your groups on this page ({{myIdsCount}})',
  'Nhóm bị xóa không còn trong danh sách. Nhóm có câu đang nằm trong đề đã xuất bản sẽ được bỏ qua.':
    'Deleted groups are removed from the list. Groups with questions in a published test will be skipped.',
  'Xóa cả các câu trong nhóm (tổng {{selectedQuestions}} câu)':
    'Also delete the questions in these groups ({{selectedQuestions}} in total)',
  'Bỏ tích thì chỉ xóa được nhóm chưa có câu, nhóm còn câu sẽ được bỏ qua.':
    'If unticked, only empty groups are deleted; groups with questions are skipped.',
  'Bộ lọc nhóm câu': 'Question group filters',
  '{{min}} câu': '{{min}} question{{min, s}}',
  '{{min}}–{{max}} câu': '{{min}}–{{max}} questions',
  'Nghe hiểu': 'Listening',
  'Đọc hiểu': 'Reading',
  Nói: 'Speaking',
  Viết: 'Writing',
  'Ngừng dùng': 'Retired',
  'Nghe và chọn câu mô tả đúng nhất bức tranh.':
    'Listen and choose the statement that best describes the picture.',
  'Nghe câu hỏi và chọn câu trả lời phù hợp nhất.':
    'Listen to the question and choose the best response.',
  'Âm thanh bài nói': 'Talk audio',
  'Âm thanh hội thoại': 'Conversation audio',
  'Bảng thông tin': 'Information table',
  'Hình ảnh đoạn văn': 'Passage image',
  'Hình ảnh, biểu đồ': 'Image, graphic',
};

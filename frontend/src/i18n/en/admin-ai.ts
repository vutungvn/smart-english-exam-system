export const adminAi: Record<string, string> = {
  'Giải thích đáp án': 'Answer explanations',
  'Phân tích năng lực': 'Skill analysis',
  'Chấm Speaking/Writing': 'Speaking/Writing grading',
  'Tạo vector kho kiến thức': 'Knowledge base embeddings',
  'Hết lượt Google (429)': 'Google quota exceeded (429)',
  'Model hết lượt theo phút hoặc theo ngày, hệ thống chuyển sang model dự phòng':
    'The model hit its per-minute or daily limit, so the system switched to a backup model',
  'Máy chủ AI lỗi, quá tải (5xx)': 'AI server error or overload (5xx)',
  'Lỗi tạm thời, đã thử lại': 'Temporary error, retried',
  'Quá thời gian chờ': 'Timed out',
  'Mất kết nối tới máy chủ AI': 'Connection to the AI server lost',
  'Mạng chập chờn hoặc đứt giữa câu trả lời': 'Unstable network, or the answer was cut off midway',
  'Giải thích lấy từ cache': 'Explanations from cache',
  'AI không trả lời kịp, đã thử lại': "The AI didn't respond in time, retried",
  'Kết quả sai cấu trúc': 'Malformed result',
  'AI trả lời không đúng mẫu nên bị bỏ, đã thử lại':
    "The AI's answer didn't match the expected format and was discarded, retried",
  'Lỗi khác': 'Other errors',
  'Key sai hoặc yêu cầu bị từ chối': 'Invalid key or rejected request',
  'Model chính': 'Primary model',
  'Dự phòng': 'Backup',
  'Không còn dùng': 'No longer used',
  '{{ms}} giây': '{{ms}} s',
  'Theo model': 'By model',
  'Model chính hết lượt thì hệ thống tự chuyển sang model dự phòng':
    'When the primary model runs out of quota, the system switches to a backup model',
  'Chưa có lượt gọi nào trong kỳ.': 'No calls in this period.',
  '{{calls}} lượt · {{value}} thành công': '{{calls}} calls · {{value}} successful',
  'Lỗi theo loại': 'Errors by type',
  'Không có lượt gọi lỗi trong kỳ': 'No failed calls in this period',
  '{{total}} lượt không thành công, đã tự thử lại hoặc chuyển model':
    '{{total}} failed call{{total, s}}, automatically retried or moved to another model',
  'Hạn mức AI': 'AI limits',
  'Giới hạn số lượt gọi AI mỗi ngày để không vượt gói miễn phí của Gemini. Lưu là có hiệu lực ngay.':
    "Limits the number of AI calls per day to stay within Gemini's free tier. Changes take effect as soon as you save.",
  'Tổng lượt AI mỗi ngày': 'Total AI calls per day',
  'Tính chung cho cả hệ thống. Hết lượt thì giải thích đáp án, trợ giảng tạm dừng, bài Speaking/Writing chờ chấm sang ngày mới.':
    'Shared by the whole system. When it runs out, answer explanations and the tutor pause, and Speaking/Writing answers wait until the next day to be graded.',
  'Giữ riêng cho chấm Speaking/Writing (%)': 'Reserved for Speaking/Writing grading (%)',
  'Giải thích đáp án, phân tích năng lực và trợ giảng chỉ được dùng phần còn lại.':
    'Answer explanations, skill analysis and the tutor can only use the rest.',
  'Giải thích đáp án, phân tích năng lực và trợ giảng dùng chung tối đa {{cap}} lượt/ngày, còn lại để chấm Speaking/Writing.':
    'Answer explanations, skill analysis and the tutor share up to {{cap}} calls/day; the rest is kept for Speaking/Writing grading.',
  'Lượt giải thích / học viên / ngày': 'Explanations / student / day',
  'Lời giải thích đã có sẵn không tính lượt. Học viên đã dùng nhiều hơn mức mới thì còn 0 lượt.':
    "Explanations that already exist don't count. Students who have already used more than the new limit have 0 left.",
  'Câu Speaking/Writing được chấm / học viên / ngày':
    'Speaking/Writing answers graded / student / day',
  'Mỗi đề đầy đủ có 19 câu, tính cả lần học viên bấm Chấm lại. Câu vượt mức chờ chấm sang ngày mới, không bị lỗi.':
    "A full test has 19 questions, including when a student clicks Re-grade. Answers over the limit wait until the next day; they don't fail.",
  'Lượt phân tích năng lực / học viên / ngày': 'Skill analyses / student / day',
  'Chỉ trừ khi AI viết xong. Số liệu không đổi thì dùng lại kết quả cũ, không tính lượt.':
    "Only counted when the AI finishes writing. If the data hasn't changed, the previous result is reused and nothing is counted.",
  'Tin hỏi trợ giảng AI / học viên / ngày': 'AI tutor messages / student / day',
  'Mỗi tin gửi tính một lượt, kể cả khi học viên bấm dừng. AI lỗi chưa trả lời được chữ nào thì trả lại lượt.':
    'Each message sent counts once, even if the student stops the reply. If the AI fails before writing anything, the message is refunded.',
  'Hạ hạn mức thấp hơn số đã dùng hôm nay thì chặn từ lượt kế tiếp. Tăng hạn mức không làm các câu đang chờ chấm chạy sớm hơn: các câu đó vẫn chờ tới giờ làm mới.':
    "If you set a limit below what has been used today, the next call is blocked. Raising a limit doesn't make waiting answers get graded sooner: they still wait until the reset time.",
  'Hôm nay': 'Today',
  'Lượt đã dùng so với hạn mức, mỗi yêu cầu thành công tính một lượt':
    'Usage against the limits; each successful request counts once',
  'Làm mới lúc {{resetAt}}': 'Resets at {{resetAt}}',
  'Đang tạm dừng: tổng lượt đã chạm mức dành cho giải thích, phân tích và trợ giảng':
    'Paused: total usage has reached the share allotted to explanations, analysis and the tutor',
  'Dừng khi tổng lượt đạt {{explanationCap}}': 'Pauses when total usage reaches {{explanationCap}}',
  '/ {{budget}} lượt': '/ {{budget}} calls',
  'Tổng lượt AI đã dùng hôm nay': 'Total AI calls used today',
  'Vạch xám: giải thích đáp án, phân tích năng lực và trợ giảng tạm dừng khi tổng lượt chạm {{explanationCap}}, phần sau vạch giữ cho chấm Speaking/Writing.':
    'Grey line: answer explanations, skill analysis and the tutor pause when total usage reaches {{explanationCap}}; the part after the line is kept for Speaking/Writing grading.',
  'Số lượt đã dùng vượt hạn mức mới. AI tạm dừng tới giờ làm mới.':
    'Usage is above the new limit. AI is paused until the reset time.',
  'Đã dùng hết lượt AI hôm nay. Bài Speaking/Writing chờ chấm sang ngày mới.':
    "Today's AI calls are used up. Speaking/Writing answers will be graded the next day.",
  'Đã dùng từ 80% lượt AI hôm nay.': "Over 80% of today's AI calls have been used.",
  'Giữ riêng {{swGradingReserved}} lượt, được dùng cả phần còn trống':
    '{{swGradingReserved}} calls reserved, plus any unused share',
  '/ {{limit}} đoạn': '/ {{limit}} chunks',
  'Số đoạn đã tạo vector hôm nay': 'Chunks embedded today',
  'Đã hết lượt hôm nay. Phần còn lại tự làm tiếp sau giờ làm mới.':
    "Today's limit has been reached. The rest will continue automatically after the reset.",
  'Hạn mức riêng, không tính vào tổng lượt ở trên.':
    'Separate limit, not counted in the total above.',
  lượt: 'uses',
  'Lượt gọi theo {{value}}': 'Calls by {{value}}',
  ngày: 'day',
  tuần: 'week',
  'Tách theo tính năng · tổng {{total}} lượt trong kỳ':
    'Split by feature · {{total}} call{{total, s}} in this period',
  'Gom theo': 'Group by',
  'Chưa có lượt gọi AI trong kỳ này': 'No AI calls in this period',
  'Học viên dùng giải thích đáp án, phân tích năng lực, trợ giảng hoặc nộp bài Speaking/Writing thì số liệu sẽ hiện ở đây.':
    'Data will appear here once students use answer explanations, skill analysis or the tutor, or submit Speaking/Writing answers.',
  'Biểu đồ lượt gọi AI qua {{pointsCount}} mốc, tổng {{total}} lượt':
    'Chart of AI calls across {{pointsCount}} points, {{total}} calls in total',
  'Lượt gọi AI theo từng mốc': 'AI calls over time',
  Ngày: 'Day',
  Tuần: 'Week',
  'Lượt gọi AI': 'AI calls',
  'Kể cả lần thử lại, model dự phòng': 'Including retries and backup models',
  'Học viên đã dùng AI': 'Students who used AI',
  'Tỉ lệ thành công': 'Success rate',
  '{{success}} lượt thành công': '{{success}} successful calls',
  'Lỗi khi gọi': 'Call errors',
  'Sai cấu trúc': 'Malformed',
  'Gói miễn phí, không quy ra tiền': 'Free tier, no cost shown',
  'Gửi đi': 'Sent',
  'Nhận về (gồm suy nghĩ)': 'Received (including thinking)',
  'Độ trễ trung bình': 'Average latency',
  'Chỉ tính lượt thành công': 'Successful calls only',
  '95% lượt nhanh hơn': '95% of calls are faster than',
  'Thống kê AI – Smart English Exam': 'AI usage – Smart English Exam',
  'Thống kê AI': 'AI usage',
  'Mức sử dụng Gemini cho giải thích đáp án, phân tích năng lực, chấm Speaking/Writing và kho kiến thức, cùng hạn mức mỗi ngày.':
    'Gemini usage for answer explanations, skill analysis, Speaking/Writing grading and the knowledge base, along with daily limits.',
  'Chưa cấu hình GEMINI_API_KEY: kết quả AI là dữ liệu giả lập, số liệu dưới đây không phản ánh mức dùng Gemini thật.':
    "GEMINI_API_KEY is not configured: AI results are simulated and the figures below don't reflect real Gemini usage.",
  'Trong kỳ': 'This period',
  'Mỗi lần gọi model là một lượt, kể cả lần thử lại và chuyển sang model dự phòng; lời giải thích lấy từ bộ nhớ đệm không tính. Ngày theo giờ Việt Nam.':
    "Every model call counts, including retries and switches to a backup model; explanations served from the cache don't count. Days are in Vietnam time.",
  'Không tải được số liệu': "Couldn't load the figures",
  'Học viên dùng giải thích đáp án hoặc nộp bài Speaking/Writing thì số liệu sẽ hiện ở đây. Thử chọn kỳ dài hơn.':
    'Data will appear here once students use answer explanations or submit Speaking/Writing answers. Try a longer period.',
  'Không tải được hạn mức AI': "Couldn't load the AI limits",
  'Rời trang khi chưa lưu?': 'Leave without saving?',
  'Thay đổi hạn mức AI chưa lưu sẽ mất.': 'Unsaved changes to the AI limits will be lost.',
  'Ở lại': 'Stay',
  'Rời trang': 'Leave page',
  'Bấm Lưu ở khối Hạn mức AI nếu muốn giữ thay đổi.':
    'Click Save in the AI limits section to keep your changes.',
  'Nhập một số nguyên': 'Enter a whole number',
  'Không được lớn hơn tổng lượt AI mỗi ngày': "Can't be larger than the total AI calls per day",
};

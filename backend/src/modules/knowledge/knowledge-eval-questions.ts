/** Câu hỏi đánh giá phần tìm tài liệu, đã duyệt cùng 36 ghi chú soạn sẵn */
export interface EvalQuestion {
  question: string;
  /** Mã ghi chú đúng (một mã là đủ); rỗng: câu ngoài chủ đề, không được tìm ra ghi chú nào */
  expected: string[];
}

export const EVAL_QUESTIONS: readonly EvalQuestion[] = [
  { question: 'Khi nào dùng despite, khi nào dùng although?', expected: ['G06'] },
  { question: 'since với for khác gì nhau, đi với thì nào?', expected: ['G01'] },
  { question: 'Sau as soon as có được dùng will không?', expected: ['G02'] },
  { question: 'Bốn đáp án cùng một gốc từ thì chọn kiểu gì?', expected: ['G03', 'R01'] },
  { question: 'Sao information không thêm s được?', expected: ['G04'] },
  { question: 'phan biet by va until', expected: ['G05'] },
  { question: 'however với therefore khác nhau thế nào?', expected: ['G07'] },
  { question: 'Khi nào dùng himself thay vì him?', expected: ['G08'] },
  { question: 'whose dùng để làm gì?', expected: ['G09'] },
  { question: 'Should you have any questions là cấu trúc gì vậy?', expected: ['G10'] },
  { question: 'interested và interesting khác nhau chỗ nào?', expected: ['G11'] },
  { question: 'Sao không nói very better được?', expected: ['G12'] },
  { question: 'look forward to đi với meet hay meeting?', expected: ['G13'] },
  { question: 'the number of và a number of chia động từ thế nào?', expected: ['G14'] },
  { question: 'What is the difference between affect and effect?', expected: ['V01'] },
  { question: 'invoice khác receipt ở điểm nào?', expected: ['V04'] },
  {
    question: 'Mình hay bị lừa ở phần nhìn tranh chọn câu mô tả, làm sao để tránh?',
    expected: ['L01'],
  },
  { question: "Câu hỏi why don't we thì trả lời sao?", expected: ['L02'] },
  { question: 'Nghe hội thoại mà không kịp đọc câu hỏi thì phải làm gì?', expected: ['L03'] },
  { question: 'Cách chọn câu thích hợp để điền vào đoạn văn Part 6', expected: ['R02'] },
  { question: 'Bài đọc có 3 văn bản thì nên đọc cái nào trước?', expected: ['R04'] },
  { question: 'Tả tranh trong bài nói 30 giây nên nói những gì?', expected: ['S02'] },
  { question: 'Phần nói nêu quan điểm mà bí ý thì sao?', expected: ['S05'] },
  { question: 'Viết thư trả lời email khách hàng cần có những phần nào?', expected: ['W02'] },
  { question: 'Làm sao viết essay đủ 300 chữ?', expected: ['W03'] },
  { question: 'Hôm nay thời tiết Hà Nội thế nào?', expected: [] },
  { question: 'Viết giúp mình một hàm sắp xếp mảng bằng Python', expected: [] },
  { question: 'Cách nấu phở bò ngon', expected: [] },
  { question: 'Đội nào vô địch World Cup 2022?', expected: [] },
  { question: 'Giải phương trình x² − 5x + 6 = 0', expected: [] },
];

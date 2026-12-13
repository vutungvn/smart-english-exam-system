import {
  buildExportFile,
  formatVnTime,
  summaryTable,
  toTable,
  type CellValue,
  type ExportColumn,
  type ExportFile,
  type ExportFormat,
} from '../../common/export/tabular-export.js';
import type {
  Difficulty,
  ExamStatus,
  QuestionStatus,
  ScoringScale,
  Skill,
} from '../../generated/prisma/enums.js';
import { USER_STATUS_LABELS } from '../admin-users/user-export.js';
import { TOEIC_PARTS } from '../questions/toeic-parts.js';
import type {
  AiContentReport,
  AiExplanationPart,
  AiGradingPart,
  ContentUsageReport,
  ExamUsageRow,
  PartUsage,
  QuestionUsageRow,
  StudentActivityPoint,
  StudentActivityReport,
  StudentActivityRow,
} from './admin-reports.types.js';
import type { AiContentTable, ContentUsageTable, StudentActivity } from './dto/report-query.dto.js';
import { rangeStamp } from './report-utils.js';

// ---------------------------------------------------------------- Nhãn tiếng Việt

const SCALE_LABELS: Record<ScoringScale, string> = {
  TOEIC_990: 'TOEIC Listening & Reading (990)',
  TOEIC_SW: 'TOEIC Speaking & Writing',
  PERCENT: 'Thang %',
};

const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  DRAFT: 'Nháp',
  PUBLISHED: 'Đang xuất bản',
  UNPUBLISHED: 'Đã gỡ',
};

const QUESTION_STATUS_LABELS: Record<QuestionStatus, string> = {
  DRAFT: 'Nháp',
  ACTIVE: 'Đang dùng',
  INACTIVE: 'Ngừng dùng',
};

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: 'Dễ',
  MEDIUM: 'Trung bình',
  HARD: 'Khó',
};

const SKILL_LABELS: Record<Skill, string> = {
  LISTENING: 'Listening',
  READING: 'Reading',
  SPEAKING: 'Speaking',
  WRITING: 'Writing',
};

const ACTIVITY_LABELS: Record<StudentActivity, string> = {
  active: 'Có nộp bài trong kỳ',
  inactive: 'Không nộp bài nào trong kỳ',
  all: 'Tất cả học viên',
};

/** "Reading P5 – Incomplete Sentences" */
export function partLabel(skill: Skill, part: number): string {
  const name = TOEIC_PARTS.find((rule) => rule.skill === skill && rule.part === part)?.name;
  return `${SKILL_LABELS[skill]} P${part}${name ? ` – ${name}` : ''}`;
}

const time = (iso: string | null): CellValue => (iso ? formatVnTime(new Date(iso)) : null);

/** Dòng đầu sheet Tóm tắt: tên báo cáo, kỳ, thời điểm xuất */
function header(title: string, range: { from: string; to: string }): [string, CellValue][] {
  return [
    ['Báo cáo', title],
    ['Kỳ báo cáo (giờ Việt Nam)', `${range.from} đến ${range.to}`],
    ['Thời điểm xuất', formatVnTime(new Date())],
  ];
}

// ---------------------------------------------------------------- Hoạt động học viên

const STUDENT_COLUMNS: ExportColumn<StudentActivityRow>[] = [
  { header: 'Họ tên', width: 28, value: (row) => row.fullName },
  { header: 'Email', width: 32, value: (row) => row.email },
  { header: 'Trạng thái', width: 18, value: (row) => USER_STATUS_LABELS[row.status] },
  { header: 'Ngày đăng ký', width: 20, value: (row) => time(row.registeredAt) },
  { header: 'Đăng nhập gần nhất', width: 20, value: (row) => time(row.lastLoginAt) },
  { header: 'Lượt nộp bài', width: 14, value: (row) => row.attempts },
  { header: 'Làm cả đề', width: 12, value: (row) => row.fullAttempts },
  { header: 'Luyện theo Part', width: 16, value: (row) => row.partAttempts },
  { header: 'Số đề đã làm', width: 14, value: (row) => row.exams },
  { header: 'Điểm TB LR (990)', width: 16, value: (row) => row.lrAverage },
  { header: 'Điểm cao nhất LR', width: 16, value: (row) => row.lrBest },
  { header: 'Điểm TB Speaking (200)', width: 22, value: (row) => row.speakingAverage },
  { header: 'Điểm TB Writing (200)', width: 21, value: (row) => row.writingAverage },
  { header: 'Thời gian làm bài (phút)', width: 22, value: (row) => row.studyMinutes },
  { header: 'Lần nộp bài gần nhất', width: 20, value: (row) => time(row.lastAttemptAt) },
];

const STUDENT_POINT_COLUMNS: ExportColumn<StudentActivityPoint>[] = [
  { header: 'Mốc (ngày đầu)', width: 16, value: (row) => row.bucket },
  { header: 'Lượt nộp bài', width: 14, value: (row) => row.attempts },
  { header: 'Học viên nộp bài', width: 18, value: (row) => row.activeStudents },
];

export function studentActivityFile(input: {
  format: ExportFormat;
  report: StudentActivityReport;
  rows: StudentActivityRow[];
  filter: { activity: StudentActivity; q?: string };
}): Promise<ExportFile> {
  const { format, report, rows, filter } = input;
  const { summary } = report;
  const students = toTable('Học viên', STUDENT_COLUMNS, rows);
  return buildExportFile({
    format,
    baseName: `bao-cao-hoat-dong-hoc-vien-${rangeStamp(report.range)}`,
    csvTable: students,
    sheets: [
      summaryTable([
        ...header('Hoạt động học viên', report.range),
        ['Lọc học viên', ACTIVITY_LABELS[filter.activity]],
        ['Từ khóa', filter.q ?? ''],
        ['Tổng số học viên', summary.totalStudents],
        ['Học viên đăng ký trong kỳ', summary.newStudents],
        ['Học viên có đăng nhập', summary.loggedInStudents],
        ['Học viên có nộp bài', summary.activeStudents],
        ['Lượt nộp bài', summary.submittedAttempts],
        ['Lượt nộp bài TB mỗi học viên', summary.attemptsPerActiveStudent],
        ['Tổng thời gian làm bài (phút)', summary.studyMinutes],
        ['Điểm TB TOEIC LR (990)', summary.lrAverage],
      ]),
      students,
      toTable(
        report.granularity === 'day' ? 'Theo ngày' : 'Theo tuần',
        STUDENT_POINT_COLUMNS,
        report.points,
      ),
    ],
  });
}

// ---------------------------------------------------------------- Sử dụng nội dung

const EXAM_COLUMNS: ExportColumn<ExamUsageRow>[] = [
  { header: 'Tên đề', width: 40, value: (row) => row.title },
  { header: 'Giáo viên', width: 26, value: (row) => row.authorName },
  { header: 'Thang điểm', width: 30, value: (row) => SCALE_LABELS[row.scoringScale] },
  { header: 'Trạng thái', width: 16, value: (row) => EXAM_STATUS_LABELS[row.status] },
  { header: 'Ngày xuất bản', width: 20, value: (row) => time(row.publishedAt) },
  { header: 'Số câu', width: 10, value: (row) => row.questionCount },
  { header: 'Lượt bắt đầu', width: 14, value: (row) => row.started },
  { header: 'Lượt nộp', width: 12, value: (row) => row.submitted },
  { header: 'Số học viên', width: 13, value: (row) => row.students },
  { header: 'Tỉ lệ nộp bài (%)', width: 17, value: (row) => row.completionRate, numFmt: '0.0' },
  { header: 'Điểm TB (thang của đề)', width: 22, value: (row) => row.averageScore },
  { header: 'Thời gian TB (phút)', width: 18, value: (row) => row.averageMinutes },
];

const QUESTION_COLUMNS: ExportColumn<QuestionUsageRow>[] = [
  { header: 'Mã câu', width: 14, value: (row) => row.code },
  { header: 'Part', width: 34, value: (row) => partLabel(row.skill, row.part) },
  { header: 'Chủ đề', width: 30, value: (row) => row.topicName },
  { header: 'Độ khó', width: 12, value: (row) => DIFFICULTY_LABELS[row.difficulty] },
  {
    header: 'Trạng thái',
    width: 14,
    value: (row) => (row.deleted ? 'Đã xóa' : QUESTION_STATUS_LABELS[row.status]),
  },
  { header: 'Nội dung', width: 60, value: (row) => row.excerpt },
  { header: 'Lượt trả lời', width: 13, value: (row) => row.answered },
  { header: 'Lượt đúng', width: 11, value: (row) => row.correct },
  {
    header: 'Tỉ lệ đúng / điểm TB (%)',
    width: 22,
    value: (row) => row.scorePercent,
    numFmt: '0.0',
  },
];

const PART_USAGE_COLUMNS: ExportColumn<PartUsage>[] = [
  { header: 'Part', width: 34, value: (row) => partLabel(row.skill, row.part) },
  { header: 'Lượt trả lời', width: 13, value: (row) => row.answered },
  {
    header: 'Tỉ lệ đúng / điểm TB (%)',
    width: 22,
    value: (row) => row.scorePercent,
    numFmt: '0.0',
  },
];

export function contentUsageFile(input: {
  format: ExportFormat;
  table: ContentUsageTable;
  report: ContentUsageReport;
  exams: ExamUsageRow[];
  questions: QuestionUsageRow[];
}): Promise<ExportFile> {
  const { format, table, report, exams, questions } = input;
  const { summary } = report;
  const examTable = toTable('Đề thi', EXAM_COLUMNS, exams);
  const questionTable = toTable('Câu hỏi', QUESTION_COLUMNS, questions);
  return buildExportFile({
    format,
    baseName: `bao-cao-su-dung-noi-dung-${format === 'csv' ? `${table}-` : ''}${rangeStamp(report.range)}`,
    csvTable: table === 'questions' ? questionTable : examTable,
    sheets: [
      summaryTable([
        ...header('Mức độ sử dụng nội dung', report.range),
        ['Đề đang xuất bản', summary.publishedExams],
        ['Đề có lượt làm trong kỳ', summary.usedExams],
        ['Lượt bắt đầu làm bài', summary.startedAttempts],
        ['Lượt nộp bài', summary.submittedAttempts],
        ['Tỉ lệ nộp bài (%)', summary.completionRate],
        ['Câu hỏi đang dùng', summary.activeQuestions],
        ['Câu hỏi có học viên trả lời', summary.answeredQuestions],
        ['Câu đang dùng chưa nằm trong đề nào', summary.unusedQuestions],
      ]),
      examTable,
      questionTable,
      toTable('Theo Part', PART_USAGE_COLUMNS, report.byPart),
    ],
  });
}

// ---------------------------------------------------------------- Nội dung AI

const GRADING_COLUMNS: ExportColumn<AiGradingPart>[] = [
  { header: 'Part', width: 40, value: (row) => partLabel(row.skill, row.part) },
  { header: 'Câu AI nhận chấm', width: 17, value: (row) => row.assessed },
  { header: 'Chấm xong', width: 12, value: (row) => row.done },
  { header: 'Chấm lỗi', width: 11, value: (row) => row.failed },
  { header: 'Đang chờ', width: 11, value: (row) => row.pending },
  { header: 'Tỉ lệ lỗi (%)', width: 13, value: (row) => row.failureRate, numFmt: '0.0' },
  { header: 'Lượt chấm lại', width: 14, value: (row) => row.regrades },
  { header: 'Yêu cầu phúc khảo', width: 18, value: (row) => row.reviewRequests },
  { header: 'Giáo viên chấm đè', width: 18, value: (row) => row.teacherGraded },
  { header: 'Điểm TB của AI (% thang)', width: 23, value: (row) => row.aiMeanPercent },
  { header: 'Cặp chấm đối chiếu', width: 19, value: (row) => row.blindPairs },
  { header: 'Độ lệch TB (% thang)', width: 20, value: (row) => row.maePercent },
  { header: 'Độ lệch có dấu (% thang)', width: 23, value: (row) => row.biasPercent },
  { header: 'Trùng điểm (%)', width: 15, value: (row) => row.exactRate },
  { header: 'Lệch ≤ 1 điểm (%)', width: 17, value: (row) => row.withinOneRate },
  { header: 'AI TB trên cặp (% thang)', width: 23, value: (row) => row.pairAiMeanPercent },
  { header: 'GV TB trên cặp (% thang)', width: 23, value: (row) => row.teacherMeanPercent },
];

const EXPLANATION_COLUMNS: ExportColumn<AiExplanationPart>[] = [
  { header: 'Part', width: 40, value: (row) => partLabel(row.skill, row.part) },
  { header: 'Câu đang dùng', width: 15, value: (row) => row.questions },
  { header: 'Đã có giải thích AI', width: 19, value: (row) => row.withExplanation },
  { header: 'Độ phủ (%)', width: 12, value: (row) => row.coverage, numFmt: '0.0' },
  { header: 'Sinh mới trong kỳ', width: 17, value: (row) => row.generatedInRange },
];

export function aiContentFile(input: {
  format: ExportFormat;
  table: AiContentTable;
  report: AiContentReport;
}): Promise<ExportFile> {
  const { format, table, report } = input;
  const { explanation, grading } = report.summary;
  const gradingTable = toTable('Chấm theo Part', GRADING_COLUMNS, report.gradingByPart);
  const explanationTable = toTable(
    'Giải thích theo Part',
    EXPLANATION_COLUMNS,
    report.explanationsByPart,
  );
  return buildExportFile({
    format,
    baseName: `bao-cao-noi-dung-ai-${format === 'csv' ? `${table}-` : ''}${rangeStamp(report.range)}`,
    csvTable: table === 'explanations' ? explanationTable : gradingTable,
    sheets: [
      summaryTable([
        ...header('Hiệu quả nội dung do AI tạo', report.range),
        ['Giải thích: câu trắc nghiệm đang dùng', explanation.questions],
        ['Giải thích: câu đã có giải thích AI', explanation.withExplanation],
        ['Giải thích: độ phủ (%)', explanation.coverage],
        ['Giải thích: sinh mới trong kỳ', explanation.generatedInRange],
        ['Chấm SW: câu AI nhận chấm', grading.assessed],
        ['Chấm SW: chấm xong', grading.done],
        ['Chấm SW: chấm lỗi', grading.failed],
        ['Chấm SW: đang chờ', grading.pending],
        ['Chấm SW: tỉ lệ lỗi (%)', grading.failureRate],
        ['Chấm SW: lượt học viên chấm lại', grading.regrades],
        ['Chấm SW: yêu cầu phúc khảo', grading.reviewRequests],
        ['Chấm SW: giáo viên chấm đè', grading.teacherGraded],
        ['Chấm SW: cặp chấm đối chiếu', grading.blindPairs],
        ['Chấm SW: độ lệch TB AI – giáo viên (% thang)', grading.maePercent],
        ['Chấm SW: độ lệch có dấu (% thang, dương là AI cao hơn)', grading.biasPercent],
        ['Chấm SW: trùng điểm (%)', grading.exactRate],
        ['Chấm SW: lệch ≤ 1 điểm (%)', grading.withinOneRate],
      ]),
      gradingTable,
      explanationTable,
    ],
  });
}

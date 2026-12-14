import { ApiProperty } from '@nestjs/swagger';
import {
  Difficulty,
  ExamStatus,
  QuestionStatus,
  QuestionType,
  ScoringScale,
  Skill,
  UserStatus,
} from '../../generated/prisma/enums.js';
import { DASHBOARD_GRANULARITIES } from '../admin-dashboard/dashboard-range.js';
import type { DashboardGranularity } from '../admin-dashboard/dashboard-range.js';
import { DashboardRangeInfo } from '../admin-dashboard/admin-dashboard.types.js';

// Khai báo class con trước class cha vì decorator của class cha tham chiếu tới chúng

const NULLABLE_NUMBER = { type: Number, nullable: true } as const;

// ================================================================ Hoạt động học viên

export class StudentActivitySummary {
  @ApiProperty({ description: 'Tổng số tài khoản học viên hiện có', example: 120 })
  totalStudents: number;

  @ApiProperty({ description: 'Học viên đăng ký trong kỳ', example: 15 })
  newStudents: number;

  @ApiProperty({ description: 'Học viên có đăng nhập trong kỳ', example: 64 })
  loggedInStudents: number;

  @ApiProperty({ description: 'Học viên có nộp ít nhất một bài trong kỳ', example: 48 })
  activeStudents: number;

  @ApiProperty({ description: 'Lượt nộp bài trong kỳ (cả đề và luyện Part)', example: 310 })
  submittedAttempts: number;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Lượt nộp bài trung bình của một học viên có hoạt động',
    example: 6.5,
  })
  attemptsPerActiveStudent: number | null;

  @ApiProperty({ description: 'Tổng thời gian làm bài (phút) của các lượt đã nộp', example: 9_400 })
  studyMinutes: number;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Điểm TB thang 990 của lượt làm cả đề TOEIC Listening & Reading',
    example: 615,
  })
  lrAverage: number | null;
}

export class StudentActivityPoint {
  @ApiProperty({ format: 'date', description: 'Ngày đầu mốc', example: '2026-12-01' })
  bucket: string;

  @ApiProperty({ description: 'Lượt nộp bài', example: 21 })
  attempts: number;

  @ApiProperty({ description: 'Số học viên có nộp bài trong mốc', example: 9 })
  activeStudents: number;
}

// GET /admin/reports/student-activity
export class StudentActivityReport {
  @ApiProperty({ type: DashboardRangeInfo })
  range: DashboardRangeInfo;

  @ApiProperty({ enum: DASHBOARD_GRANULARITIES, enumName: 'DashboardGranularity' })
  granularity: DashboardGranularity;

  @ApiProperty({ format: 'date-time' })
  generatedAt: string;

  @ApiProperty({ type: StudentActivitySummary })
  summary: StudentActivitySummary;

  @ApiProperty({ type: [StudentActivityPoint], description: 'Tăng dần, đủ mọi mốc trong kỳ' })
  points: StudentActivityPoint[];
}

// GET /admin/reports/student-activity/students
export class StudentActivityRow {
  @ApiProperty({ format: 'uuid' })
  userId: string;

  @ApiProperty()
  fullName: string;

  @ApiProperty()
  email: string;

  @ApiProperty({ enum: UserStatus, enumName: 'UserStatus' })
  status: UserStatus;

  @ApiProperty({ format: 'date-time' })
  registeredAt: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastLoginAt: string | null;

  @ApiProperty({ description: 'Lượt nộp bài trong kỳ', example: 8 })
  attempts: number;

  @ApiProperty({ description: 'Trong đó: làm cả đề', example: 3 })
  fullAttempts: number;

  @ApiProperty({ description: 'Trong đó: luyện theo Part', example: 5 })
  partAttempts: number;

  @ApiProperty({ description: 'Số đề khác nhau đã nộp', example: 4 })
  exams: number;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'Điểm TB TOEIC LR (thang 990)', example: 640 })
  lrAverage: number | null;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'Điểm cao nhất TOEIC LR', example: 705 })
  lrBest: number | null;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'Điểm TB Speaking (0–200)', example: 140 })
  speakingAverage: number | null;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'Điểm TB Writing (0–200)', example: 150 })
  writingAverage: number | null;

  @ApiProperty({ description: 'Tổng thời gian làm bài (phút)', example: 245 })
  studyMinutes: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastAttemptAt: string | null;
}

// ================================================================ Sử dụng nội dung

export class ContentUsageSummary {
  @ApiProperty({ description: 'Đề đang xuất bản (hiện trạng)', example: 12 })
  publishedExams: number;

  @ApiProperty({ description: 'Đề có lượt làm bắt đầu trong kỳ', example: 9 })
  usedExams: number;

  @ApiProperty({ description: 'Lượt bắt đầu làm bài trong kỳ, tính cả lượt hủy', example: 340 })
  startedAttempts: number;

  @ApiProperty({ description: 'Trong số đó, lượt đã nộp', example: 290 })
  submittedAttempts: number;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'submitted / started (%)', example: 85.3 })
  completionRate: number | null;

  @ApiProperty({ description: 'Câu hỏi đang dùng (ACTIVE)', example: 800 })
  activeQuestions: number;

  @ApiProperty({ description: 'Câu hỏi có học viên trả lời trong kỳ', example: 420 })
  answeredQuestions: number;

  @ApiProperty({ description: 'Câu ACTIVE chưa nằm trong đề nào', example: 35 })
  unusedQuestions: number;
}

export class ExamUsageBrief {
  @ApiProperty({ format: 'uuid' })
  examId: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ example: 40 })
  started: number;

  @ApiProperty({ example: 35 })
  submitted: number;
}

export class PartUsage {
  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ example: 5 })
  part: number;

  @ApiProperty({ description: 'Lượt trả lời trong các bài đã nộp', example: 1_250 })
  answered: number;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Listening/Reading: tỉ lệ đúng (%) · Speaking/Writing: điểm TB quy về % thang',
    example: 68.4,
  })
  scorePercent: number | null;
}

// GET /admin/reports/content-usage
export class ContentUsageReport {
  @ApiProperty({ type: DashboardRangeInfo })
  range: DashboardRangeInfo;

  @ApiProperty({ format: 'date-time' })
  generatedAt: string;

  @ApiProperty({ type: ContentUsageSummary })
  summary: ContentUsageSummary;

  @ApiProperty({ type: [ExamUsageBrief], description: '10 đề có nhiều lượt nộp nhất' })
  topExams: ExamUsageBrief[];

  @ApiProperty({ type: [PartUsage], description: 'Theo thứ tự L1…L4, R5…R7, S1…S5, W1…W3' })
  byPart: PartUsage[];
}

// GET /admin/reports/content-usage/exams
export class ExamUsageRow {
  @ApiProperty({ format: 'uuid' })
  examId: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ description: 'Giáo viên soạn đề' })
  authorName: string;

  @ApiProperty({ enum: ScoringScale, enumName: 'ScoringScale' })
  scoringScale: ScoringScale;

  @ApiProperty({ enum: ExamStatus, enumName: 'ExamStatus' })
  status: ExamStatus;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  publishedAt: string | null;

  @ApiProperty({ example: 200 })
  questionCount: number;

  @ApiProperty({ description: 'Lượt bắt đầu trong kỳ', example: 40 })
  started: number;

  @ApiProperty({ description: 'Lượt đã nộp', example: 35 })
  submitted: number;

  @ApiProperty({ description: 'Số học viên khác nhau', example: 20 })
  students: number;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'submitted / started (%)', example: 87.5 })
  completionRate: number | null;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Điểm TB theo thang của đề, lượt làm cả đề đã có điểm',
    example: 610,
  })
  averageScore: number | null;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Thời gian làm cả đề trung bình (phút)',
    example: 95,
  })
  averageMinutes: number | null;
}

// GET /admin/reports/content-usage/questions
export class QuestionUsageRow {
  @ApiProperty({ format: 'uuid' })
  questionId: string;

  @ApiProperty({ type: String, nullable: true, example: 'P5-001' })
  code: string | null;

  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ example: 5 })
  part: number;

  @ApiProperty({ enum: QuestionType, enumName: 'QuestionType' })
  type: QuestionType;

  @ApiProperty({ enum: Difficulty, enumName: 'Difficulty' })
  difficulty: Difficulty;

  @ApiProperty({ enum: QuestionStatus, enumName: 'QuestionStatus' })
  status: QuestionStatus;

  @ApiProperty({ description: 'Câu đã bị xóa (vẫn giữ số liệu bài làm cũ)' })
  deleted: boolean;

  @ApiProperty({ description: 'Nội dung câu, tối đa 160 ký tự' })
  excerpt: string;

  @ApiProperty()
  topicName: string;

  @ApiProperty({ description: 'Lượt trả lời trong các bài đã nộp', example: 42 })
  answered: number;

  @ApiProperty({ description: 'Lượt đúng (câu trắc nghiệm)', example: 30 })
  correct: number;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Trắc nghiệm: tỉ lệ đúng (%) · Speaking/Writing: điểm TB quy về % thang',
    example: 71.4,
  })
  scorePercent: number | null;
}

// ================================================================ Nội dung AI

export class AiExplanationSummary {
  @ApiProperty({ description: 'Câu trắc nghiệm đang dùng (ACTIVE)', example: 760 })
  questions: number;

  @ApiProperty({ description: 'Trong đó, câu đã có giải thích AI', example: 310 })
  withExplanation: number;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'withExplanation / questions (%)',
    example: 40.8,
  })
  coverage: number | null;

  @ApiProperty({ description: 'Giải thích sinh mới hoặc sinh lại trong kỳ', example: 85 })
  generatedInRange: number;
}

export class AiExplanationPart {
  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ example: 5 })
  part: number;

  @ApiProperty({ example: 120 })
  questions: number;

  @ApiProperty({ example: 60 })
  withExplanation: number;

  @ApiProperty({ ...NULLABLE_NUMBER, example: 50 })
  coverage: number | null;

  @ApiProperty({ example: 12 })
  generatedInRange: number;
}

/** Số liệu chấm Speaking/Writing bằng AI của một nhóm câu (toàn bộ hoặc một Part) */
export class AiGradingStats {
  @ApiProperty({ description: 'Câu trả lời AI nhận chấm trong kỳ', example: 220 })
  assessed: number;

  @ApiProperty({ description: 'AI chấm xong', example: 205 })
  done: number;

  @ApiProperty({ description: 'AI chấm lỗi (hết số lần thử)', example: 5 })
  failed: number;

  @ApiProperty({ description: 'Đang chờ chấm', example: 10 })
  pending: number;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'failed / (done + failed) (%)', example: 2.4 })
  failureRate: number | null;

  @ApiProperty({ description: 'Lượt học viên bấm "Chấm lại"', example: 14 })
  regrades: number;

  @ApiProperty({ description: 'Câu học viên yêu cầu giáo viên phúc khảo', example: 6 })
  reviewRequests: number;

  @ApiProperty({ description: 'Câu có bản giáo viên chấm (ghi đè điểm AI)', example: 30 })
  teacherGraded: number;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'Điểm TB của AI, quy về % thang', example: 72.5 })
  aiMeanPercent: number | null;

  @ApiProperty({
    description: 'Cặp điểm chấm đối chiếu (giáo viên chấm khi chưa thấy điểm AI)',
    example: 25,
  })
  blindPairs: number;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Độ lệch tuyệt đối TB giữa AI và giáo viên, % thang',
    example: 8.5,
  })
  maePercent: number | null;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Độ lệch có dấu TB (dương: AI chấm cao hơn), % thang',
    example: 3.1,
  })
  biasPercent: number | null;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'Tỉ lệ AI chấm trùng điểm (%)', example: 44 })
  exactRate: number | null;

  @ApiProperty({ ...NULLABLE_NUMBER, description: 'Tỉ lệ lệch không quá 1 điểm (%)', example: 92 })
  withinOneRate: number | null;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Điểm TB của giáo viên trên các cặp đối chiếu, % thang',
    example: 69.4,
  })
  teacherMeanPercent: number | null;

  @ApiProperty({
    ...NULLABLE_NUMBER,
    description: 'Điểm TB của AI trên cùng các cặp đối chiếu, % thang',
    example: 72.5,
  })
  pairAiMeanPercent: number | null;
}

export class AiGradingPart extends AiGradingStats {
  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ example: 2 })
  part: number;
}

export class AiContentSummary {
  @ApiProperty({ type: AiExplanationSummary })
  explanation: AiExplanationSummary;

  @ApiProperty({ type: AiGradingStats })
  grading: AiGradingStats;
}

// GET /admin/reports/ai-content
export class AiContentReport {
  @ApiProperty({ type: DashboardRangeInfo })
  range: DashboardRangeInfo;

  @ApiProperty({ format: 'date-time' })
  generatedAt: string;

  @ApiProperty({ type: AiContentSummary })
  summary: AiContentSummary;

  @ApiProperty({ type: [AiGradingPart], description: 'Theo thứ tự S1…S5, W1…W3' })
  gradingByPart: AiGradingPart[];

  @ApiProperty({ type: [AiExplanationPart], description: 'Theo thứ tự L1…L4, R5…R7' })
  explanationsByPart: AiExplanationPart[];
}

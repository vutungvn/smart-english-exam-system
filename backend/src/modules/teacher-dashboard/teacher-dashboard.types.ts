import { ApiProperty } from '@nestjs/swagger';
import { Skill } from '../../generated/prisma/enums.js';
import {
  DashboardExamStats,
  DashboardRangeInfo,
} from '../admin-dashboard/admin-dashboard.types.js';

// Khai báo class con trước class cha vì decorator của class cha tham chiếu tới chúng

export class TeacherAttemptStats {
  @ApiProperty({ description: 'Lượt bắt đầu trong kỳ, tính cả lượt đã hủy', example: 48 })
  started: number;

  @ApiProperty({ description: 'Trong số đó, lượt đã nộp bài', example: 41 })
  completed: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'completed / started (%); null khi chưa có lượt nào',
    example: 85.4,
  })
  completionRate: number | null;

  @ApiProperty({ description: 'Số học viên khác nhau có làm bài trong kỳ', example: 23 })
  students: number;
}

export class TeacherSkillResult {
  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Listening/Reading: % câu đúng; Speaking/Writing: % điểm đạt được. Câu bỏ trống tính 0, câu ' +
      'chờ chấm chưa tính; null khi chưa có dữ liệu',
    example: 62.5,
  })
  percent: number | null;

  @ApiProperty({ description: 'Số lượt câu đã tính vào percent', example: 820 })
  scored: number;

  @ApiProperty({ description: 'Số lượt câu Speaking/Writing chờ chấm, chưa tính', example: 3 })
  pending: number;
}

export class TeacherWrongQuestion {
  @ApiProperty({ format: 'uuid' })
  questionId: string;

  @ApiProperty({ type: String, nullable: true, example: 'P5-001' })
  code: string | null;

  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ example: 5 })
  part: number;

  @ApiProperty({ description: 'Nội dung câu, tối đa 160 ký tự' })
  excerpt: string;

  @ApiProperty({ example: 'Thì của động từ' })
  topicName: string;

  @ApiProperty({ description: 'Lượt trả lời (không tính bỏ trống)', example: 20 })
  answered: number;

  @ApiProperty({ example: 15 })
  wrong: number;

  @ApiProperty({ description: 'wrong / answered (%)', example: 75 })
  wrongPercent: number;
}

/** Khối cần quyền exam.view */
export class TeacherExamOverview {
  @ApiProperty({ type: DashboardExamStats, description: 'Đề của giáo viên, số hiện tại' })
  exams: DashboardExamStats;

  @ApiProperty({ type: TeacherAttemptStats })
  attempts: TeacherAttemptStats;

  @ApiProperty({ type: [TeacherSkillResult], description: 'Luôn đủ 4 kỹ năng' })
  skills: TeacherSkillResult[];
}

export class TeacherBankPart {
  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ example: 5 })
  part: number;

  @ApiProperty({ description: 'Số câu dùng được để ghép đề trong ngân hàng chung', example: 45 })
  available: number;

  @ApiProperty({ description: 'Trong số đó, câu do giáo viên này soạn', example: 20 })
  mine: number;

  @ApiProperty({ description: 'Số câu của Part trong một đề TOEIC đầy đủ', example: 30 })
  required: number;
}

/** Khối cần quyền question.view */
export class TeacherQuestionOverview {
  @ApiProperty({
    type: [TeacherWrongQuestion],
    description: 'Câu trắc nghiệm có tỉ lệ sai cao nhất trong các đề của giáo viên, trong kỳ',
  })
  mostWrong: TeacherWrongQuestion[];

  @ApiProperty({ type: [TeacherBankPart], description: 'Đủ mọi Part, theo thứ tự chuẩn' })
  bank: TeacherBankPart[];
}

/** Khối cần quyền grading.view */
export class TeacherGradingOverview {
  @ApiProperty({ description: 'Số câu ở hàng chờ trang Chấm lại bài (mọi đề)', example: 4 })
  waiting: number;
}

// GET /teacher/dashboard/overview
export class TeacherDashboardOverview {
  @ApiProperty({ type: DashboardRangeInfo })
  range: DashboardRangeInfo;

  @ApiProperty({
    format: 'date-time',
    description: 'Thời điểm tổng hợp số liệu trong kỳ (có thể lấy từ cache)',
  })
  generatedAt: string;

  @ApiProperty({
    type: TeacherExamOverview,
    nullable: true,
    description: 'null khi không có quyền xem đề thi',
  })
  exam: TeacherExamOverview | null;

  @ApiProperty({
    type: TeacherQuestionOverview,
    nullable: true,
    description: 'null khi không có quyền xem câu hỏi',
  })
  question: TeacherQuestionOverview | null;

  @ApiProperty({
    type: TeacherGradingOverview,
    nullable: true,
    description: 'null khi không có quyền xem bài cần chấm',
  })
  grading: TeacherGradingOverview | null;
}

// POST /teacher/dashboard/refresh
export class TeacherDashboardRefreshResult {
  @ApiProperty({ format: 'date-time' })
  refreshedAt: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { Skill } from '../../generated/prisma/enums.js';
import type { Assessment, Severity } from '../progress/ability-stats.js';
import type { SuggestionReason } from './practice-rules.js';

const ASSESSMENTS: Assessment[] = ['WEAK', 'STRONG', 'OK', 'INSUFFICIENT_DATA'];
const SEVERITIES: Severity[] = ['SEVERE', 'MODERATE'];
const REASONS: SuggestionReason[] = ['WEAK', 'INSUFFICIENT_DATA'];

export type PracticeSetStatus = 'IN_PROGRESS' | 'NOT_SUBMITTED' | 'SUBMITTED';
const SET_STATUSES: PracticeSetStatus[] = ['IN_PROGRESS', 'NOT_SUBMITTED', 'SUBMITTED'];

/** Một chủ đề Listening/Reading chọn được khi tạo bộ */
export class PracticeTopicOption {
  @ApiProperty({ format: 'uuid' })
  topicId: string;

  @ApiProperty({ example: 'P5/P6 – Từ loại' })
  name: string;

  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ type: 'integer', isArray: true })
  parts: number[];

  @ApiProperty({ type: 'integer', description: 'Số câu đang dùng trong ngân hàng' })
  activeQuestions: number;

  @ApiProperty({ type: 'integer', description: 'Số câu đang dùng mà học viên chưa làm lần nào' })
  unseenQuestions: number;

  @ApiProperty({
    type: 'number',
    nullable: true,
    description: '% đúng trong 90 ngày; null khi chưa làm câu nào của chủ đề',
  })
  accuracy: number | null;

  @ApiProperty({ type: 'integer', description: 'Số lượt câu đã làm trong 90 ngày' })
  total: number;

  @ApiProperty({
    enum: ASSESSMENTS,
    enumName: 'AbilityAssessment',
    nullable: true,
    description: 'Đánh giá theo số liệu năng lực; null khi chưa làm',
  })
  assessment: Assessment | null;

  @ApiProperty({ enum: SEVERITIES, enumName: 'AbilitySeverity', nullable: true })
  severity: Severity | null;
}

/** Chủ đề nên luyện, theo thứ tự ưu tiên */
export class PracticeSuggestion extends PracticeTopicOption {
  @ApiProperty({
    enum: REASONS,
    enumName: 'PracticeSuggestionReason',
    description:
      'WEAK: chủ đề đang yếu · INSUFFICIENT_DATA: đã làm ít câu, nên làm thêm để có số liệu',
  })
  reason: SuggestionReason;
}

/** Lời khuyên của một chủ đề lấy từ lần phân tích năng lực gần nhất (không gọi AI thêm) */
export class PracticeTopicAdvice {
  @ApiProperty({ format: 'uuid' })
  topicId: string;

  @ApiProperty({ description: 'Vì sao có thể yếu' })
  explanation: string;

  @ApiProperty({ type: [String], description: 'Việc nên làm' })
  actions: string[];
}

export class PracticeLastResult {
  @ApiProperty({ format: 'uuid' })
  attemptId: string;

  @ApiProperty({ type: String, format: 'date-time' })
  submittedAt: Date;

  @ApiProperty({ type: 'number', nullable: true, description: '% câu đúng' })
  scaledScore: number | null;

  @ApiProperty({ type: 'integer' })
  correctCount: number;
}

export class PracticeSetItem {
  @ApiProperty({ format: 'uuid', description: 'Id bộ (cũng là id đề để làm lại)' })
  id: string;

  @ApiProperty({ example: 'Luyện tập: Part 5 – Từ loại' })
  title: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: 'integer' })
  questionCount: number;

  @ApiProperty({ enum: Skill, enumName: 'Skill', isArray: true })
  skills: Skill[];

  @ApiProperty({
    enum: SET_STATUSES,
    enumName: 'PracticeSetStatus',
    description:
      'IN_PROGRESS: đang có bài làm dở · NOT_SUBMITTED: chưa nộp lần nào (bài đầu đã hủy) · ' +
      'SUBMITTED: đã nộp ít nhất một lần, không có bài dở',
  })
  status: PracticeSetStatus;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Bài đang làm dở' })
  inProgressAttemptId: string | null;

  @ApiProperty({ type: 'integer', description: 'Số lần đã nộp' })
  attemptCount: number;

  @ApiProperty({ type: PracticeLastResult, nullable: true, description: 'Lần nộp gần nhất' })
  lastResult: PracticeLastResult | null;
}

export class PracticeDailyQuota {
  @ApiProperty({ type: 'integer', example: 10 })
  limit: number;

  @ApiProperty({ type: 'integer', description: 'Số bộ đã tạo hôm nay (kể cả bộ đã bỏ)' })
  used: number;

  @ApiProperty({ type: 'integer' })
  remaining: number;

  @ApiProperty({ type: String, format: 'date-time', description: '0h ngày mai giờ Việt Nam' })
  resetAt: Date;
}

/** Dữ liệu cho trang tạo bộ luyện tập */
export class PracticeRecommendations {
  @ApiProperty({
    type: [PracticeSuggestion],
    description:
      'Tối đa 5: chủ đề yếu (hụt ngưỡng nhiều trước, rồi nhiều câu hơn, rồi đang giảm); không có chủ ' +
      'đề yếu thì chủ đề chưa đủ mẫu. Bỏ chủ đề không còn câu đang dùng',
  })
  suggestions: PracticeSuggestion[];

  @ApiProperty({
    type: [PracticeTopicOption],
    description: 'Mọi chủ đề Listening/Reading có câu đang dùng (tự chọn), theo kỹ năng rồi tên',
  })
  topics: PracticeTopicOption[];

  @ApiProperty({ type: [PracticeTopicAdvice], description: 'Theo lần phân tích năng lực gần nhất' })
  advice: PracticeTopicAdvice[];

  @ApiProperty({ type: 'integer', isArray: true, example: [10, 20, 30] })
  questionCounts: number[];

  @ApiProperty({ type: 'integer', example: 3 })
  maxTopics: number;

  @ApiProperty({ type: 'integer', example: 5, description: 'Chọn được ít hơn thì không tạo bộ' })
  minQuestions: number;

  @ApiProperty({ type: PracticeDailyQuota })
  quota: PracticeDailyQuota;

  @ApiProperty({
    type: PracticeSetItem,
    nullable: true,
    description: 'Bộ đang làm dở: phải làm tiếp hoặc bỏ trước khi tạo bộ mới',
  })
  unfinished: PracticeSetItem | null;
}

export class PracticeSetCreated {
  @ApiProperty({ type: PracticeSetItem })
  practiceSet: PracticeSetItem;

  @ApiProperty({ format: 'uuid', description: 'Bài làm vừa bắt đầu: mở ngay màn làm bài' })
  attemptId: string;

  @ApiProperty({ type: 'integer', description: 'Số câu học viên chọn' })
  requestedCount: number;

  @ApiProperty({
    type: 'integer',
    description: 'Số câu thực tế (ít hơn requestedCount khi ngân hàng không đủ câu)',
  })
  questionCount: number;

  @ApiProperty({ type: PracticeDailyQuota })
  quota: PracticeDailyQuota;
}

export class PracticeSetDiscarded {
  @ApiProperty({
    description:
      'true: bộ chưa nộp lần nào nên bị xóa · false: bộ đã nộp trước đó, chỉ hủy bài làm lại đang dở',
  })
  removed: boolean;
}

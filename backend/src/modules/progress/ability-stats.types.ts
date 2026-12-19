import { ApiProperty } from '@nestjs/swagger';
import { Difficulty, Skill } from '../../generated/prisma/enums.js';
import type {
  AbilityItemKind,
  Assessment,
  DataStatus,
  Severity,
  TrendDirection,
} from './ability-stats.js';
import { AccuracyStat, OpenPartProgress, PartProgress } from './progress.types.js';

const DATA_STATUSES: DataStatus[] = ['ENOUGH', 'LOW', 'NONE'];
const TREND_DIRECTIONS: TrendDirection[] = [
  'IMPROVING',
  'DECLINING',
  'STABLE',
  'INSUFFICIENT_DATA',
];
const ASSESSMENTS: Assessment[] = ['WEAK', 'STRONG', 'OK', 'INSUFFICIENT_DATA'];
const SEVERITIES: Severity[] = ['SEVERE', 'MODERATE'];
const ITEM_KINDS: AbilityItemKind[] = ['TOPIC', 'OPEN_PART', 'CRITERION'];

const ASSESSMENT_NOTE =
  'WEAK: đủ mẫu và dưới ngưỡng yếu · STRONG: đạt ngưỡng mạnh · OK: giữa hai ngưỡng · ' +
  'INSUFFICIENT_DATA: chưa đủ mẫu để kết luận';

export class AbilityTrend {
  @ApiProperty({
    enum: TREND_DIRECTIONS,
    enumName: 'AbilityTrendDirection',
    description:
      'So kỳ 30 ngày gần nhất với 60 ngày trước đó: chênh ≥ 5 điểm % là IMPROVING/DECLINING; ' +
      'một kỳ thiếu mẫu là INSUFFICIENT_DATA',
  })
  direction: TrendDirection;

  @ApiProperty({ type: 'number', nullable: true, description: 'Tỉ lệ kỳ gần đây (%)' })
  recent: number | null;

  @ApiProperty({ type: 'number', nullable: true, description: 'Tỉ lệ kỳ trước (%)' })
  previous: number | null;

  @ApiProperty({ type: 'number', nullable: true, description: 'recent − previous (điểm %)' })
  delta: number | null;
}

export class AbilityWindowInfo {
  @ApiProperty({ type: String, format: 'date-time', description: 'Bắt đầu khoảng 90 ngày' })
  from: Date;

  @ApiProperty({ type: String, format: 'date-time', description: 'Bắt đầu kỳ gần đây (30 ngày)' })
  recentFrom: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  to: Date;
}

export class AbilitySkill {
  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({
    enum: DATA_STATUSES,
    enumName: 'AbilityDataStatus',
    description:
      'ENOUGH: trắc nghiệm ≥ 20 lượt câu, Speaking/Writing ≥ 3 câu đã có điểm · LOW: có làm nhưng ' +
      'chưa đủ · NONE: chưa làm (không bị coi là yếu)',
  })
  dataStatus: DataStatus;

  @ApiProperty({
    type: 'integer',
    description: 'Trắc nghiệm: số lượt câu · Speaking/Writing: số câu đã có điểm',
  })
  samples: number;

  @ApiProperty({
    type: 'number',
    nullable: true,
    description: 'Trắc nghiệm: % đúng · Speaking/Writing: % điểm so với điểm tối đa',
  })
  rate: number | null;

  @ApiProperty({
    type: 'integer',
    description: 'Speaking/Writing: số câu chờ chấm hoặc chấm lỗi (chưa tính); trắc nghiệm luôn 0',
  })
  pending: number;

  @ApiProperty({
    type: 'integer',
    description:
      'Trắc nghiệm: số lượt câu bỏ trống · Speaking/Writing: số câu bỏ trống (0 điểm, không tính câu chờ chấm)',
  })
  skipped: number;

  @ApiProperty({
    type: 'number',
    nullable: true,
    description: 'skipped / samples (%); null khi chưa có mẫu',
  })
  skipRate: number | null;

  @ApiProperty({
    description:
      'Bỏ trống nhiều: skipRate ≥ 30% và đủ mẫu (trắc nghiệm ≥ 10 lượt câu, Speaking/Writing ≥ 3 câu). ' +
      'Gợi ý vấn đề làm không hết bài (thời gian, bỏ dở) chứ không hẳn thiếu kiến thức',
  })
  highSkip: boolean;

  @ApiProperty({ type: AbilityTrend })
  trend: AbilityTrend;
}

export class AbilityDifficulty extends AccuracyStat {
  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ enum: Difficulty, enumName: 'Difficulty' })
  difficulty: Difficulty;
}

export class AbilityTopic extends AccuracyStat {
  @ApiProperty({ format: 'uuid' })
  topicId: string;

  @ApiProperty({ example: 'P5/P6 – Từ loại' })
  name: string;

  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ type: 'integer', isArray: true })
  parts: number[];

  @ApiProperty({ enum: ASSESSMENTS, enumName: 'AbilityAssessment', description: ASSESSMENT_NOTE })
  assessment: Assessment;

  @ApiProperty({
    enum: SEVERITIES,
    enumName: 'AbilitySeverity',
    nullable: true,
    description:
      'Chỉ khi WEAK: SEVERE hụt ngưỡng yếu hơn 30 điểm % (trắc nghiệm đúng dưới 50%), còn lại MODERATE',
  })
  severity: Severity | null;

  @ApiProperty({ type: AbilityTrend })
  trend: AbilityTrend;
}

export class AbilityOpenPart extends OpenPartProgress {
  @ApiProperty({
    type: 'integer',
    description: 'Số câu bỏ trống (nằm trong scored, tính 0 điểm)',
  })
  blank: number;

  @ApiProperty({ enum: ASSESSMENTS, enumName: 'AbilityAssessment', description: ASSESSMENT_NOTE })
  assessment: Assessment;

  @ApiProperty({ enum: SEVERITIES, enumName: 'AbilitySeverity', nullable: true })
  severity: Severity | null;

  @ApiProperty({ type: AbilityTrend })
  trend: AbilityTrend;
}

export class AbilityCriterion {
  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ example: 'grammar' })
  key: string;

  @ApiProperty({ example: 'Ngữ pháp' })
  label: string;

  @ApiProperty({ type: 'integer', description: 'Số câu đã chấm có điểm tiêu chí này' })
  samples: number;

  @ApiProperty({ type: 'number', nullable: true, description: 'Điểm trung bình 0–5' })
  average: number | null;

  @ApiProperty({ type: 'number', nullable: true, description: 'average / 5, quy ra %' })
  rate: number | null;

  @ApiProperty({ enum: ASSESSMENTS, enumName: 'AbilityAssessment', description: ASSESSMENT_NOTE })
  assessment: Assessment;

  @ApiProperty({ enum: SEVERITIES, enumName: 'AbilitySeverity', nullable: true })
  severity: Severity | null;

  @ApiProperty({ type: AbilityTrend })
  trend: AbilityTrend;
}

/** Một mục trong danh sách điểm yếu ưu tiên hoặc điểm mạnh */
export class AbilityItemView {
  @ApiProperty({
    enum: ITEM_KINDS,
    enumName: 'AbilityItemKind',
    description:
      'TOPIC: chủ đề trắc nghiệm · OPEN_PART: dạng câu Speaking/Writing · CRITERION: tiêu chí',
  })
  kind: AbilityItemKind;

  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ type: 'integer', nullable: true, description: 'OPEN_PART: Part; còn lại null' })
  part: number | null;

  @ApiProperty({ type: 'integer', isArray: true, description: 'TOPIC: các Part dùng chủ đề' })
  parts: number[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  topicId: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'CRITERION: khóa tiêu chí' })
  criterion: string | null;

  @ApiProperty({ example: 'P5/P6 – Từ loại' })
  name: string;

  @ApiProperty({ type: 'number', description: '% đúng hoặc % điểm' })
  rate: number;

  @ApiProperty({ type: 'number', description: 'Ngưỡng yếu của loại mục (%)' })
  threshold: number;

  @ApiProperty({ type: 'number', description: 'threshold − rate (dương là hụt)' })
  gap: number;

  @ApiProperty({ type: 'integer', description: 'Số lượt câu hoặc số câu đã có điểm' })
  samples: number;

  @ApiProperty({ enum: SEVERITIES, enumName: 'AbilitySeverity', nullable: true })
  severity: Severity | null;

  @ApiProperty({ type: AbilityTrend })
  trend: AbilityTrend;
}

export class AbilityThresholds {
  @ApiProperty({ type: 'integer', example: 90 })
  windowDays: number;

  @ApiProperty({ type: 'integer', example: 30 })
  recentDays: number;

  @ApiProperty({ type: 'integer', example: 5, description: 'Chủ đề: số lượt câu tối thiểu' })
  minTopicQuestions: number;

  @ApiProperty({ type: 'number', example: 80, description: 'Chủ đề yếu khi đúng dưới mức này (%)' })
  weakAccuracy: number;

  @ApiProperty({ type: 'number', example: 90, description: 'Chủ đề mạnh khi đúng từ mức này (%)' })
  strongAccuracy: number;

  @ApiProperty({ type: 'integer', example: 3, description: 'Speaking/Writing: số câu tối thiểu' })
  minOpenScored: number;

  @ApiProperty({ type: 'number', example: 60, description: 'Dạng câu, tiêu chí yếu khi dưới (%)' })
  openWeakPercent: number;

  @ApiProperty({ type: 'number', example: 80, description: 'Dạng câu, tiêu chí mạnh khi từ (%)' })
  openStrongPercent: number;

  @ApiProperty({ type: 'number', example: 30, description: 'Hụt ngưỡng yếu hơn mức này là nặng' })
  severeGap: number;

  @ApiProperty({ type: 'number', example: 5, description: 'Chênh lệch hai kỳ để có xu hướng' })
  trendDelta: number;

  @ApiProperty({
    type: 'integer',
    example: 20,
    description: 'Đủ dữ liệu: số lượt câu trắc nghiệm (hoặc minOpenScored câu Speaking/Writing)',
  })
  enoughChoiceQuestions: number;

  @ApiProperty({ type: 'number', example: 30, description: 'Bỏ trống nhiều khi từ mức này (%)' })
  highSkipPercent: number;

  @ApiProperty({
    type: 'integer',
    example: 10,
    description: 'Trắc nghiệm: số lượt câu tối thiểu để xét bỏ trống nhiều',
  })
  minSkipChoiceQuestions: number;
}

/** Số liệu năng lực 90 ngày gần nhất: đầu vào của AI phân tích và trang Phân tích */
export class AbilityStats {
  @ApiProperty({ type: AbilityWindowInfo })
  window: AbilityWindowInfo;

  @ApiProperty({
    description:
      'Đủ dữ liệu để phân tích: ≥ 20 lượt câu trắc nghiệm hoặc ≥ 3 câu Speaking/Writing đã có điểm',
  })
  enoughData: boolean;

  @ApiProperty({ type: [AbilitySkill], description: 'Luôn đủ 4 kỹ năng: L, R, S, W' })
  skills: AbilitySkill[];

  @ApiProperty({ type: [PartProgress], description: 'Trắc nghiệm theo Part (L1…L4, R5…R7)' })
  parts: PartProgress[];

  @ApiProperty({
    type: [AbilityDifficulty],
    description: 'Trắc nghiệm theo độ khó của từng kỹ năng',
  })
  difficulties: AbilityDifficulty[];

  @ApiProperty({
    type: [AbilityDifficulty],
    description: 'Hổng kiến thức nền: kỹ năng có ≥ 5 lượt câu Dễ mà đúng dưới 80%',
  })
  foundationGaps: AbilityDifficulty[];

  @ApiProperty({ type: [AbilityTopic], description: 'Mọi chủ đề đã làm, yếu nhất trước' })
  topics: AbilityTopic[];

  @ApiProperty({ type: [AbilityOpenPart], description: 'Speaking/Writing theo dạng câu' })
  openParts: AbilityOpenPart[];

  @ApiProperty({ type: [AbilityCriterion], description: 'Speaking/Writing theo tiêu chí (0–5)' })
  criteria: AbilityCriterion[];

  @ApiProperty({
    type: [AbilityItemView],
    description:
      'Điểm yếu ưu tiên (chủ đề, dạng câu, tiêu chí), tối đa 5: hụt ngưỡng nhiều nhất trước, rồi ' +
      'nhiều câu hơn, rồi xu hướng giảm',
  })
  weaknesses: AbilityItemView[];

  @ApiProperty({
    type: [AbilityItemView],
    description: 'Điểm mạnh, tối đa 5 (tối đa 3 chủ đề), cao nhất trước',
  })
  strengths: AbilityItemView[];

  @ApiProperty({ type: AbilityThresholds })
  thresholds: AbilityThresholds;
}

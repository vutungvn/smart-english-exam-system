import { ApiProperty } from '@nestjs/swagger';
import {
  AiAnalysisFallback,
  AiAnalysisSource,
  AiAnalysisStatus,
  Skill,
} from '../../generated/prisma/enums.js';
import { AiQuota } from '../ai-explanations/ai-explanations.types.js';
import type { AbilityItemKind } from '../progress/ability-stats.js';
import { AbilityStats } from '../progress/ability-stats.types.js';
import type { AnalysisContent, AnalysisWeaknessNote } from './analysis.js';

const ITEM_KINDS: AbilityItemKind[] = ['TOPIC', 'OPEN_PART', 'CRITERION'];

export class AnalysisWeaknessNoteView implements AnalysisWeaknessNote {
  @ApiProperty({ enum: ITEM_KINDS, enumName: 'AbilityItemKind' })
  kind: AbilityItemKind;

  @ApiProperty({ enum: Skill, enumName: 'Skill' })
  skill: Skill;

  @ApiProperty({ type: 'integer', nullable: true })
  part: number | null;

  @ApiProperty({ type: 'integer', isArray: true })
  parts: number[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  topicId: string | null;

  @ApiProperty({ type: String, nullable: true })
  criterion: string | null;

  @ApiProperty({ example: 'P5/P6 – Từ loại' })
  name: string;

  @ApiProperty({ description: 'Vì sao có thể yếu' })
  explanation: string;

  @ApiProperty({ type: [String], description: '2–3 việc nên làm' })
  actions: string[];
}

export class AnalysisContentView implements AnalysisContent {
  @ApiProperty({ description: 'Nhận xét tổng quan' })
  summary: string;

  @ApiProperty({
    type: [AnalysisWeaknessNoteView],
    description: 'Đúng các điểm yếu của stats.weaknesses, cùng thứ tự; con số lấy từ stats',
  })
  weaknesses: AnalysisWeaknessNoteView[];

  @ApiProperty({ description: 'Ghi nhận điểm mạnh; "" khi không có' })
  strengths: string;

  @ApiProperty({ type: [String], description: 'Lưu ý (bỏ trống nhiều, hổng kiến thức nền), ≤ 3' })
  notes: string[];
}

export class AiAnalysisView {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    enum: AiAnalysisStatus,
    enumName: 'AiAnalysisStatus',
    description: 'PENDING: đang chạy nền (hỏi lại sau vài giây) · DONE: xong',
  })
  status: AiAnalysisStatus;

  @ApiProperty({
    enum: AiAnalysisSource,
    enumName: 'AiAnalysisSource',
    nullable: true,
    description: 'AI: do AI viết · RULE: lời khuyên soạn sẵn theo quy tắc; null khi đang chạy',
  })
  source: AiAnalysisSource | null;

  @ApiProperty({
    enum: AiAnalysisFallback,
    enumName: 'AiAnalysisFallback',
    nullable: true,
    description:
      'Chỉ khi RULE: AI_ERROR (AI lỗi hoặc trả sai cấu trúc) · AI_BUDGET_EXHAUSTED (hệ thống ' +
      'tạm hết lượt AI) · USER_QUOTA_EXCEEDED (học viên hết lượt trong lúc chờ)',
  })
  fallbackReason: AiAnalysisFallback | null;

  @ApiProperty({ type: AnalysisContentView, nullable: true, description: 'null khi đang chạy' })
  content: AnalysisContentView | null;

  @ApiProperty({ type: AbilityStats, description: 'Số liệu năng lực tại lúc yêu cầu phân tích' })
  stats: AbilityStats;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'gemini-3.5-flash-lite',
    description: '"fake" khi chưa có API key; null khi đang chạy hoặc theo quy tắc',
  })
  model: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ type: Date, nullable: true })
  completedAt: Date | null;
}

export class AiAnalysisRequest {
  @ApiProperty({ type: AiAnalysisView })
  analysis: AiAnalysisView;

  @ApiProperty({
    description:
      'true: số liệu không đổi so với lần AI phân tích gần nhất, trả lại kết quả đó, không tính lượt',
  })
  reused: boolean;

  @ApiProperty({ type: AiQuota, description: 'Lượt phân tích bằng AI hôm nay' })
  quota: AiQuota;
}

export class AiAnalysisLatest {
  @ApiProperty({
    type: AiAnalysisView,
    nullable: true,
    description: 'Lần phân tích mới nhất; null khi chưa phân tích lần nào',
  })
  analysis: AiAnalysisView | null;

  @ApiProperty({
    description:
      'true: học viên đã làm thêm bài (số liệu hiện tại khác lần phân tích này), nên mời phân tích lại',
  })
  statsChanged: boolean;

  @ApiProperty({ type: AiQuota, description: 'Lượt phân tích bằng AI hôm nay' })
  quota: AiQuota;
}

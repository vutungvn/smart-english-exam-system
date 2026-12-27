import type {
  AbilityAssessment,
  AbilityItemView,
  AbilitySkill,
  AbilityStats,
  AbilityTrend,
  AiAnalysisFallback,
  AiAnalysisLatest,
  AiAnalysisView,
  Skill,
} from '@/api/generated';
import { SKILL_META } from '@/features/dashboard/skill-meta';
import { formatPercent } from '@/features/progress/progress-meta';
import { msg, t, type Msg } from '@/i18n';
import { localDateTimeFormat } from '@/i18n/format';

export const ANALYSIS_PATH = '/app/ai-analysis';

/** Hỏi lại trạng thái lượt đang chạy mỗi 3 giây */
export const ANALYSIS_POLL_MS = 3000;
/** Chạy quá lâu (hàng đợi đang bận): báo học viên chờ thêm */
export const ANALYSIS_SLOW_MS = 2 * 60_000;

const CHOICE_SKILLS: readonly Skill[] = ['LISTENING', 'READING'];

export const isChoiceSkill = (skill: Skill) => CHOICE_SKILLS.includes(skill);

/** Kết quả mẫu khi máy chủ chưa có khóa AI */
export const isSampleAnalysis = (analysis: Pick<AiAnalysisView, 'model'>) =>
  analysis.model === 'fake';

// ---------------------------------------------------------------
// Nguồn số liệu hiển thị
// ---------------------------------------------------------------

/**
 * Đã có lần phân tích: dùng số liệu chụp lúc phân tích để con số khớp với lời nhận xét. Chưa có thì
 * dùng số liệu hiện tại
 */
export function displayStats(
  analysis: AiAnalysisView | null | undefined,
  current: AbilityStats | undefined,
): AbilityStats | undefined {
  return analysis?.stats ?? current;
}

/** Số đã có so với điều kiện đủ dữ liệu: lượt câu trắc nghiệm, câu Speaking/Writing đã có điểm */
export function dataProgress(stats: AbilityStats) {
  const choice = stats.skills
    .filter((skill) => isChoiceSkill(skill.skill))
    .reduce((sum, skill) => sum + skill.samples, 0);
  const open = stats.skills
    .filter((skill) => !isChoiceSkill(skill.skill))
    .reduce((sum, skill) => sum + skill.samples, 0);
  return {
    choice,
    open,
    needChoice: stats.thresholds.enoughChoiceQuestions,
    needOpen: stats.thresholds.minOpenScored,
  };
}

/** Chưa làm kỹ năng nào trong khoảng thời gian */
export const hasNoData = (stats: AbilityStats) =>
  stats.skills.every((skill) => skill.dataStatus === 'NONE');

// ---------------------------------------------------------------
// Nút Phân tích
// ---------------------------------------------------------------

export type AnalyzeActionKind =
  | 'HIDDEN'
  | 'PENDING'
  | 'NOT_ENOUGH_DATA'
  | 'NO_QUOTA'
  | 'FIRST'
  | 'UP_TO_DATE'
  | 'RETRY_AI'
  | 'STATS_CHANGED';

export interface AnalyzeAction {
  kind: AnalyzeActionKind;
  label: string;
  disabled: boolean;
}

const ACTION_LABEL: Record<AnalyzeActionKind, Msg> = {
  HIDDEN: msg(''),
  PENDING: msg('Đang phân tích…'),
  NOT_ENOUGH_DATA: msg('Phân tích năng lực'),
  NO_QUOTA: msg('Phân tích năng lực'),
  FIRST: msg('Phân tích năng lực'),
  UP_TO_DATE: msg('Phân tích lại'),
  RETRY_AI: msg('Thử lại với AI'),
  STATS_CHANGED: msg('Phân tích lại'),
};

/**
 * Trạng thái nút theo quyền, dữ liệu, lần phân tích mới nhất và lượt còn lại. enoughData undefined:
 * chưa biết (không tải được số liệu hiện tại) thì để máy chủ quyết định
 */
export function analyzeAction(input: {
  canCreate: boolean;
  latest: AiAnalysisLatest | undefined;
  enoughData: boolean | undefined;
}): AnalyzeAction {
  const { canCreate, latest, enoughData } = input;
  const make = (kind: AnalyzeActionKind, disabled = false): AnalyzeAction => ({
    kind,
    label: t(ACTION_LABEL[kind]),
    disabled,
  });
  if (!canCreate) return make('HIDDEN', true);

  const analysis = latest?.analysis ?? null;
  if (analysis?.status === 'PENDING') return make('PENDING', true);
  if (enoughData === false) return make('NOT_ENOUGH_DATA', true);

  // Kết quả AI còn đúng với số liệu: bấm lại chỉ nhận kết quả cũ, không tính lượt
  const upToDate = analysis?.source === 'AI' && !latest?.statsChanged;
  if (upToDate) return make('UP_TO_DATE');
  if (latest && latest.quota.remaining <= 0) return make('NO_QUOTA', true);
  if (!analysis) return make('FIRST');
  if (analysis.source === 'RULE' && !latest?.statsChanged) return make('RETRY_AI');
  return make('STATS_CHANGED');
}

// ---------------------------------------------------------------
// Nguồn nội dung
// ---------------------------------------------------------------

export const FALLBACK_LABEL: Record<AiAnalysisFallback, Msg> = {
  AI_ERROR: msg('AI đang bận hoặc trả lời chưa đúng mẫu'),
  AI_BUDGET_EXHAUSTED: msg('Hệ thống tạm hết lượt AI hôm nay'),
  USER_QUOTA_EXCEEDED: msg('Bạn đã hết lượt phân tích bằng AI hôm nay'),
};

/** "Nhận xét bởi AI" hoặc "Lời khuyên theo quy tắc · <lý do>" */
export function sourceLabel(analysis: Pick<AiAnalysisView, 'source' | 'fallbackReason'>): string {
  if (analysis.source === 'AI') return t('Nhận xét bởi AI');
  const reason = analysis.fallbackReason ? FALLBACK_LABEL[analysis.fallbackReason] : null;
  return reason
    ? t('Lời khuyên theo quy tắc · {{reason}}', { reason: t(reason) })
    : t('Lời khuyên theo quy tắc');
}

// ---------------------------------------------------------------
// Radar 4 kỹ năng
// ---------------------------------------------------------------

export interface RadarPoint {
  skill: Skill;
  label: string;
  /** null: chưa làm, không vẽ (không coi là 0%) */
  value: number | null;
  /** "Chưa làm", "Ít dữ liệu" hoặc null */
  note: string | null;
  lowData: boolean;
}

export function radarPoints(skills: readonly AbilitySkill[]): RadarPoint[] {
  return skills.map((skill) => ({
    skill: skill.skill,
    label: SKILL_META[skill.skill].label,
    value: skill.dataStatus === 'NONE' ? null : skill.rate,
    note:
      skill.dataStatus === 'NONE'
        ? t('Chưa làm')
        : skill.dataStatus === 'LOW'
          ? t('Ít dữ liệu')
          : null,
    lowData: skill.dataStatus === 'LOW',
  }));
}

/** "Đúng 62.5%" (trắc nghiệm) hoặc "Đạt 40% điểm" (Speaking/Writing) */
export function rateText(skill: Skill, rate: number | null): string {
  return isChoiceSkill(skill)
    ? t('Đúng {{rate}}', { rate: formatPercent(rate) })
    : t('Đạt {{rate}} điểm', { rate: formatPercent(rate) });
}

/** "tăng 12 điểm %" khi có xu hướng rõ; null khi ổn định hoặc thiếu mẫu */
export function trendText(trend: AbilityTrend): string | null {
  if (trend.delta === null) return null;
  const delta = formatPercent(Math.abs(trend.delta)).replace('%', '');
  if (trend.direction === 'IMPROVING')
    return t('tăng {{delta}} điểm % trong 30 ngày gần đây', { delta });
  if (trend.direction === 'DECLINING')
    return t('giảm {{delta}} điểm % trong 30 ngày gần đây', { delta });
  return null;
}

// ---------------------------------------------------------------
// Điểm yếu, điểm mạnh, chi tiết
// ---------------------------------------------------------------

/** "Reading · Part 5, 6", "Writing · Part 3" hoặc "Speaking · Tiêu chí" */
export function itemScope(item: Pick<AbilityItemView, 'kind' | 'skill' | 'part' | 'parts'>) {
  const skill = SKILL_META[item.skill].label;
  if (item.kind === 'CRITERION') return t('{{skill}} · Tiêu chí', { skill });
  const parts = item.kind === 'OPEN_PART' && item.part !== null ? [item.part] : item.parts;
  return parts.length ? `${skill} · Part ${parts.join(', ')}` : skill;
}

export const ASSESSMENT_LABEL: Record<AbilityAssessment, { label: Msg; tone: string }> = {
  WEAK: { label: msg('Yếu'), tone: 'bg-danger-soft text-destructive' },
  STRONG: { label: msg('Mạnh'), tone: 'bg-success-soft text-success' },
  OK: { label: msg('Ổn'), tone: 'bg-background text-muted-foreground' },
  INSUFFICIENT_DATA: { label: msg('Chưa đủ mẫu'), tone: 'bg-background text-subtle' },
};

// ---------------------------------------------------------------
// Thẻ Trang chủ
// ---------------------------------------------------------------

export type DashboardCardKind = 'ANALYZED' | 'PENDING' | 'INVITE' | 'LOCKED';

export function dashboardCardKind(
  latest: AiAnalysisLatest,
  enoughData: boolean | undefined,
): DashboardCardKind {
  const { analysis } = latest;
  if (analysis?.status === 'PENDING') return 'PENDING';
  if (analysis) return 'ANALYZED';
  return enoughData === false ? 'LOCKED' : 'INVITE';
}

const SAMPLE_PREFIX = /^\[Dữ liệu mẫu, chưa gọi AI\]\s*/;

/** Câu đầu của nhận xét (bỏ nhãn dữ liệu mẫu), tối đa khoảng 200 ký tự */
export function firstSentence(text: string, max = 200): string {
  const plain = text.replace(SAMPLE_PREFIX, '').trim();
  const [sentence] = plain.split(/(?<=[.!?])\s+/);
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
}

// ---------------------------------------------------------------
// Thời gian (giờ Việt Nam)
// ---------------------------------------------------------------

const timeFormat = localDateTimeFormat({
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Ho_Chi_Minh',
});

const dateTimeFormat = localDateTimeFormat({
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Ho_Chi_Minh',
});

/** "14:00" */
export const formatResetTime = (iso: string) => timeFormat.format(new Date(iso));

/** "23/12/2026, 14:05" */
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

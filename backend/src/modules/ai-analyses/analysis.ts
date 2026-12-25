import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Skill } from '../../generated/prisma/enums.js';
import type { Pseudonyms } from '../../infra/ai/anonymizer.service.js';
import type {
  AbilityItemKind,
  Assessment,
  DataStatus,
  Severity,
  TrendDirection,
} from '../progress/ability-stats.js';
import type {
  AbilityItemView,
  AbilityStats,
  AbilityTrend,
} from '../progress/ability-stats.types.js';
import { ruleAdvice, SKILL_LABELS, weaknessRef } from './rule-advice.js';

/** Đổi prompt, cấu trúc kết quả hoặc dữ liệu gửi AI thì tăng số này: số liệu cũ coi như đã đổi */
export const ANALYSIS_VERSION = 2;

/** Tiền tố mã tạm của điểm yếu gửi AI (W1, W2…) */
export const WEAKNESS_PREFIX = 'W';

const SUMMARY_MAX = 1500;
const EXPLANATION_MAX = 800;
const ACTION_MAX = 300;
const STRENGTHS_MAX = 600;
const NOTE_MAX = 400;
const NOTES_LIMIT = 3;

/**
 * Mã tạm (W1…) và giá trị thô (SEVERE, LISTENING…) không được xuất hiện trong lời văn: học viên
 * không hiểu. Chỉ bắt chữ IN HOA nên "Listening", "Reading" viết thường vẫn hợp lệ
 */
const RAW_VALUE_IN_TEXT =
  /\bW\d{1,2}\b|\b(?:SEVERE|MODERATE|IMPROVING|DECLINING|STABLE|INSUFFICIENT_DATA|LISTENING|READING|SPEAKING|WRITING|TOPIC|OPEN_PART|CRITERION)\b/;

// Giá trị gửi AI viết sẵn bằng chữ dễ hiểu, vì AI hay chép nguyên giá trị vào lời văn
const SEVERITY_TEXT: Record<Severity, string> = { SEVERE: 'yếu nặng', MODERATE: 'yếu vừa' };
const TREND_TEXT: Record<TrendDirection, string> = {
  IMPROVING: 'đang tăng',
  DECLINING: 'đang giảm',
  STABLE: 'ổn định',
  INSUFFICIENT_DATA: 'chưa đủ dữ liệu để so sánh',
};
const DATA_STATUS_TEXT: Record<DataStatus, string> = {
  ENOUGH: 'đủ dữ liệu',
  LOW: 'ít dữ liệu',
  NONE: 'chưa làm',
};
const ASSESSMENT_TEXT: Record<Assessment, string> = {
  WEAK: 'yếu',
  STRONG: 'mạnh',
  OK: 'ổn',
  INSUFFICIENT_DATA: 'chưa đủ mẫu',
};
const KIND_TEXT: Record<AbilityItemKind, string> = {
  TOPIC: 'chủ đề trắc nghiệm',
  OPEN_PART: 'dạng câu Speaking/Writing',
  CRITERION: 'tiêu chí chấm Speaking/Writing',
};

/** Một điểm yếu kèm lời giải thích; phần định danh lấy từ số liệu hệ thống, không lấy từ AI */
export interface AnalysisWeaknessNote {
  kind: AbilityItemKind;
  skill: Skill;
  part: number | null;
  parts: number[];
  topicId: string | null;
  criterion: string | null;
  name: string;
  explanation: string;
  actions: string[];
}

/** Nội dung một lần phân tích, chung cho kết quả AI và lời khuyên theo quy tắc */
export interface AnalysisContent {
  summary: string;
  /** Đúng thứ tự stats.weaknesses */
  weaknesses: AnalysisWeaknessNote[];
  /** "" khi không có điểm mạnh */
  strengths: string;
  notes: string[];
}

// ---------------------------------------------------------------
// Dấu vân tay số liệu
// ---------------------------------------------------------------

/**
 * Băm nội dung số liệu, bỏ mốc ngày (window) để cùng số liệu ở hai thời điểm cho cùng dấu. Chỉ tính
 * trên số liệu vừa tính (không tính lại từ bản lưu JSON) để thứ tự khóa luôn giống nhau
 */
export function fingerprintOf(stats: AbilityStats): string {
  // JSON.stringify bỏ khóa có giá trị undefined
  return createHash('sha256')
    .update(JSON.stringify({ v: ANALYSIS_VERSION, stats: { ...stats, window: undefined } }))
    .digest('hex');
}

// ---------------------------------------------------------------
// Dữ liệu gửi AI: chỉ số liệu, không id (chủ đề, học viên, bài làm)
// ---------------------------------------------------------------

function trendView(trend: AbilityTrend) {
  return {
    direction: TREND_TEXT[trend.direction],
    recentPercent: trend.recent,
    previousPercent: trend.previous,
    deltaPoints: trend.delta,
  };
}

function itemView(item: AbilityItemView) {
  return {
    type: KIND_TEXT[item.kind],
    skill: SKILL_LABELS[item.skill],
    ...(item.kind === 'TOPIC' ? { parts: item.parts } : {}),
    ...(item.kind === 'OPEN_PART' ? { part: item.part } : {}),
    name: item.name,
    ratePercent: item.rate,
    samples: item.samples,
  };
}

/** Số liệu năng lực ẩn danh; điểm yếu mang mã tạm theo đúng thứ tự codes */
export function analysisPayload(stats: AbilityStats, codes: readonly string[]) {
  const { thresholds } = stats;
  return {
    windowDays: thresholds.windowDays,
    recentDays: thresholds.recentDays,
    thresholds: {
      topicWeakBelowPercent: thresholds.weakAccuracy,
      topicStrongFromPercent: thresholds.strongAccuracy,
      speakingWritingWeakBelowPercent: thresholds.openWeakPercent,
      speakingWritingStrongFromPercent: thresholds.openStrongPercent,
      severeGapPoints: thresholds.severeGap,
      highSkipFromPercent: thresholds.highSkipPercent,
    },
    skills: stats.skills.map((skill) => ({
      skill: SKILL_LABELS[skill.skill],
      dataStatus: DATA_STATUS_TEXT[skill.dataStatus],
      samples: skill.samples,
      ratePercent: skill.rate,
      waitingForGrading: skill.pending,
      skipped: skill.skipped,
      skipRatePercent: skill.skipRate,
      highSkip: skill.highSkip,
      trend: trendView(skill.trend),
    })),
    choiceParts: stats.parts.map((part) => ({
      skill: SKILL_LABELS[part.skill],
      part: part.part,
      name: part.name,
      questions: part.total,
      correct: part.correct,
      wrong: part.wrong,
      skipped: part.skipped,
      accuracyPercent: part.accuracy,
    })),
    speakingWritingParts: stats.openParts
      .filter((part) => part.total > 0)
      .map((part) => ({
        skill: SKILL_LABELS[part.skill],
        part: part.part,
        name: part.name,
        scoredQuestions: part.scored,
        blankQuestions: part.blank,
        scorePercent: part.percent,
        assessment: ASSESSMENT_TEXT[part.assessment],
        trend: trendView(part.trend),
      })),
    criteria: stats.criteria
      .filter((criterion) => criterion.samples > 0)
      .map((criterion) => ({
        skill: SKILL_LABELS[criterion.skill],
        criterion: criterion.label,
        averageOutOf5: criterion.average,
        samples: criterion.samples,
        assessment: ASSESSMENT_TEXT[criterion.assessment],
        trend: trendView(criterion.trend),
      })),
    foundationGaps: stats.foundationGaps.map((gap) => ({
      skill: SKILL_LABELS[gap.skill],
      easyQuestions: gap.total,
      easyAccuracyPercent: gap.accuracy,
    })),
    weaknesses: stats.weaknesses.map((item, index) => ({
      code: codes[index],
      ...itemView(item),
      weakBelowPercent: item.threshold,
      severity: item.severity ? SEVERITY_TEXT[item.severity] : null,
      trend: trendView(item.trend),
    })),
    strengths: stats.strengths.map(itemView),
  };
}

export type AnalysisPayload = ReturnType<typeof analysisPayload>;

export const ANALYSIS_SYSTEM = [
  'You are a TOEIC study coach for Vietnamese learners.',
  'You receive pre-computed statistics of one learner over the last days (JSON). The system already decided which items are weaknesses and strengths: explain them, do not re-judge them.',
  'Write everything in Vietnamese, friendly and concrete, addressing the learner directly as "bạn" (never "học viên"). Keep TOEIC terms and Part names in English (Part 5, Incomplete Sentences...). Write skill names exactly as Listening, Reading, Speaking, Writing.',
  'Write for the learner, not for a developer: never copy JSON field names or raw values (ratePercent, severity, highSkip, dataStatus...) and never write words in ALL CAPS.',
  'Use only numbers that appear in the data; never invent scores, percentages, question counts or facts.',
  'summary: 3-5 sentences on the current level across the skills that have data, their trends and the most important point. Skills with dataStatus "chưa làm" were not practised: do not call them weak.',
  'weaknesses: exactly one entry per weakness code given, no more, no less. The screen already shows each weakness\'s percentage, threshold and number of questions next to your text, so do not repeat them. In 2-3 sentences explain the likely causes specific to this question type or criterion (and the trend when it is "đang giảm"); say "đây là điểm yếu nặng" in plain words when severity is "yếu nặng". Then give 2-3 concrete, practical actions.',
  'Never write the codes (W1, W2...) in any text: refer to items by their name.',
  'strengths: 1-2 sentences acknowledging the strengths; empty string when there is none.',
  'notes: at most 3 short notes. When highSkip is true, say the learner leaves many questions blank and advise finishing the test and managing time, which is different from studying knowledge. When foundationGaps is not empty, advise reviewing basic knowledge before hard questions. Otherwise notes may be empty.',
].join('\n');

export function analysisPrompt(payload: AnalysisPayload): string {
  const codes = payload.weaknesses.map((item) => item.code);
  return [
    `Weakness codes to explain (exactly these, in this order): ${codes.length ? codes.join(', ') : 'none'}.`,
    '',
    'Learner statistics:',
    JSON.stringify(payload, null, 2),
  ].join('\n');
}

// ---------------------------------------------------------------
// Kết quả AI
// ---------------------------------------------------------------

/** Kết quả AI phải có đúng một mục cho mỗi mã điểm yếu đã gửi, không mục lạ, không quá dài */
export function analysisSchema(codes: readonly string[]) {
  const code = codes.length > 0 ? z.enum(codes as [string, ...string[]]) : z.string();
  return z
    .object({
      summary: z.string().min(1).max(SUMMARY_MAX).describe('Nhận xét tổng quan 3–5 câu tiếng Việt'),
      weaknesses: z
        .array(
          z.object({
            code: code.describe('Mã điểm yếu đã cho'),
            explanation: z
              .string()
              .min(1)
              .max(EXPLANATION_MAX)
              .describe('Vì sao có thể yếu, 2–3 câu tiếng Việt'),
            actions: z
              .array(z.string().min(1).max(ACTION_MAX))
              .min(2)
              .max(3)
              .describe('2–3 việc cụ thể nên làm'),
          }),
        )
        .length(codes.length)
        .refine(
          (items) => new Set(items.map((item) => item.code)).size === items.length,
          'Mỗi điểm yếu chỉ một mục',
        )
        .describe('Đúng một mục cho mỗi mã điểm yếu đã cho'),
      strengths: z.string().max(STRENGTHS_MAX).describe('Ghi nhận điểm mạnh, "" khi không có'),
      notes: z
        .array(z.string().min(1).max(NOTE_MAX))
        .max(NOTES_LIMIT)
        .describe('Lưu ý về bỏ trống nhiều, hổng kiến thức nền'),
    })
    .refine(
      (output) =>
        ![
          output.summary,
          output.strengths,
          ...output.notes,
          ...output.weaknesses.flatMap((item) => [item.explanation, ...item.actions]),
        ].some((text) => RAW_VALUE_IN_TEXT.test(text)),
      'Không được nhắc mã điểm yếu hoặc giá trị thô trong lời văn',
    );
}

export type AnalysisOutput = z.infer<ReturnType<typeof analysisSchema>>;

/** Đổi mã tạm về điểm yếu thật, giữ thứ tự của số liệu */
export function toContent(
  output: AnalysisOutput,
  pseudonyms: Pseudonyms<AbilityItemView>,
): AnalysisContent {
  const byCode = new Map(output.weaknesses.map((item) => [item.code, item]));
  return {
    summary: output.summary,
    weaknesses: pseudonyms.codes.map((code) => {
      const item = pseudonyms.resolve(code);
      const note = byCode.get(code);
      // Schema đã bắt đủ mã nên không xảy ra; vẫn kiểm tra để kiểu chặt
      if (!item || !note) throw new Error(`Thiếu điểm yếu ${code}`);
      return { ...weaknessRef(item), explanation: note.explanation, actions: note.actions };
    }),
    strengths: output.strengths,
    notes: output.notes,
  };
}

/** Kết quả mẫu khi chưa có GEMINI_API_KEY: lời khuyên theo quy tắc, ghi rõ là dữ liệu mẫu */
export function fakeAnalysis(stats: AbilityStats, codes: readonly string[]): AnalysisOutput {
  const advice = ruleAdvice(stats);
  return {
    summary: `[Dữ liệu mẫu, chưa gọi AI] ${advice.summary}`.slice(0, SUMMARY_MAX),
    weaknesses: codes.map((code, index) => ({
      code,
      explanation: advice.weaknesses[index].explanation.slice(0, EXPLANATION_MAX),
      actions: advice.weaknesses[index].actions,
    })),
    strengths: advice.strengths.slice(0, STRENGTHS_MAX),
    notes: advice.notes,
  };
}

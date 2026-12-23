import { describe, expect, it } from 'vitest';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { AiAnalysisFallback, Difficulty, Skill } from '../../generated/prisma/enums.js';
import { AnonymizerService } from '../../infra/ai/anonymizer.service.js';
import {
  abilityWindow,
  buildAbilityStats,
  type ChoiceRow,
  type OpenAnswerRow,
} from '../progress/ability-stats.js';
import type { AbilityItemView, AbilityStats } from '../progress/ability-stats.types.js';
import type { TopicInfo } from '../progress/progress-stats.js';
import {
  analysisPayload,
  analysisPrompt,
  analysisSchema,
  fakeAnalysis,
  fingerprintOf,
  toContent,
  WEAKNESS_PREFIX,
  type AnalysisOutput,
} from './analysis.js';
import { fallbackOf } from './analysis-runner.service.js';
import { formatPercent, ruleAdvice } from './rule-advice.js';

const { LISTENING, READING, WRITING } = Skill;
const NOW = new Date('2026-12-19T00:00:00Z');

const T_READING = '11111111-1111-4111-8111-111111111111';
const T_STRONG = '22222222-2222-4222-8222-222222222222';
const T_SKIP = '33333333-3333-4333-8333-333333333333';

const topics = new Map<string, TopicInfo>([
  [T_READING, { id: T_READING, name: 'P5/P6 – Từ loại', skill: READING, parts: [5] }],
  [T_STRONG, { id: T_STRONG, name: 'Part 2 – Câu hỏi Wh', skill: LISTENING, parts: [2] }],
  [T_SKIP, { id: T_SKIP, name: 'Part 3 – Hội thoại', skill: LISTENING, parts: [3] }],
]);

const choice = (over: Partial<ChoiceRow> & Pick<ChoiceRow, 'total' | 'correct'>): ChoiceRow => ({
  skill: READING,
  part: 5,
  topicId: T_READING,
  difficulty: Difficulty.EASY,
  recent: true,
  wrong: over.total - over.correct,
  ...over,
});

const writing = (score: number): OpenAnswerRow => ({
  skill: WRITING,
  part: 3,
  recent: true,
  status: 'SCORED',
  score,
  criteria: { grammar: 1, vocabulary: 2, coherence: 2, task: 2 },
});

/**
 * Reading Từ loại đúng 25% (yếu nặng, câu Dễ → hổng nền) · Listening Part 2 đúng 95% (mạnh) · Listening
 * Part 3 bỏ trống 12/20 (bỏ trống nhiều) · Writing Part 3 điểm thấp, ngữ pháp 1/5
 */
function sampleStats(now = NOW, readingCorrect = 5): AbilityStats {
  return buildAbilityStats(
    abilityWindow(now),
    [
      choice({ total: 20, correct: readingCorrect }),
      ...[
        { part: 2, topicId: T_STRONG, total: 20, correct: 19 },
        { part: 3, topicId: T_SKIP, total: 20, correct: 6, wrong: 2 },
      ].map((row) => choice({ skill: LISTENING, difficulty: Difficulty.MEDIUM, ...row })),
    ],
    [writing(1), writing(1), writing(1)],
    topics,
  );
}

const anonymizer = new AnonymizerService();
const pseudonymsOf = (stats: AbilityStats) =>
  anonymizer.pseudonymize<AbilityItemView>(stats.weaknesses, WEAKNESS_PREFIX);

describe('fingerprintOf', () => {
  it('cùng số liệu ở hai thời điểm cho cùng dấu; đổi một con số thì khác dấu', () => {
    const today = sampleStats();
    const later = sampleStats(new Date('2026-12-25T00:00:00Z'));
    expect(later.window.to).not.toEqual(today.window.to);
    expect(fingerprintOf(later)).toBe(fingerprintOf(today));
    expect(fingerprintOf(sampleStats(NOW, 6))).not.toBe(fingerprintOf(today));
    expect(fingerprintOf(today)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('analysisPayload, analysisPrompt', () => {
  const stats = sampleStats();
  const { codes } = pseudonymsOf(stats);
  const prompt = analysisPrompt(analysisPayload(stats, codes));

  it('không có mã chủ đề thật, qua được kiểm tra ẩn danh', () => {
    expect(stats.weaknesses.some((item) => item.topicId === T_READING)).toBe(true);
    for (const id of [T_READING, T_STRONG, T_SKIP]) expect(prompt).not.toContain(id);
    expect(() => anonymizer.assertAnonymous(prompt, ['Nguyễn Văn An'])).not.toThrow();
  });

  it('điểm yếu mang mã tạm theo thứ tự, kèm tên và tín hiệu bỏ trống, hổng nền', () => {
    const payload = analysisPayload(stats, codes);
    expect(payload.weaknesses.map((item) => item.code)).toEqual(
      stats.weaknesses.map((_, index) => `W${index + 1}`),
    );
    expect(payload.weaknesses[0]).toMatchObject({
      name: 'P5/P6 – Từ loại',
      skill: 'Reading',
      severity: 'yếu nặng',
    });
    expect(payload.skills.find((skill) => skill.skill === 'Listening')?.highSkip).toBe(true);
    expect(payload.foundationGaps).toEqual([
      { skill: 'Reading', easyQuestions: 20, easyAccuracyPercent: 25 },
    ]);
    // Giá trị thô không được gửi đi (AI hay chép nguyên vào lời văn)
    expect(prompt).not.toMatch(/SEVERE|MODERATE|DECLINING|INSUFFICIENT_DATA|"READING"|"LISTENING"/);
    expect(prompt).toContain(`exactly these, in this order): ${codes.join(', ')}`);
  });
});

describe('analysisSchema', () => {
  const stats = sampleStats();
  const { codes } = pseudonymsOf(stats);
  const schema = analysisSchema(codes);
  const valid = (): AnalysisOutput => fakeAnalysis(stats, codes);

  it('kết quả mẫu hợp lệ', () => {
    expect(codes.length).toBeGreaterThan(1);
    expect(schema.safeParse(valid()).success).toBe(true);
  });

  it('thiếu điểm yếu, mục lạ, trùng mục đều sai', () => {
    const output = valid();
    const missing = { ...output, weaknesses: output.weaknesses.slice(1) };
    const unknown = {
      ...output,
      weaknesses: [...output.weaknesses.slice(1), { ...output.weaknesses[0], code: 'W9' }],
    };
    const duplicated = {
      ...output,
      weaknesses: [...output.weaknesses.slice(1), output.weaknesses[1]],
    };
    for (const bad of [missing, unknown, duplicated]) {
      expect(schema.safeParse(bad).success).toBe(false);
    }
  });

  it('quá dài, thiếu việc cần làm, nhắc mã tạm trong lời văn đều sai', () => {
    const output = valid();
    const [first, ...rest] = output.weaknesses;
    const cases = [
      { ...output, summary: 'x'.repeat(1501) },
      { ...output, weaknesses: [{ ...first, actions: ['Một việc'] }, ...rest] },
      { ...output, weaknesses: [{ ...first, explanation: 'Mục W1 còn yếu.' }, ...rest] },
      {
        ...output,
        weaknesses: [{ ...first, explanation: 'Mức độ nghiêm trọng là SEVERE.' }, ...rest],
      },
      { ...output, summary: 'Kỹ năng LISTENING còn yếu.' },
      { ...output, notes: ['a', 'b', 'c', 'd'] },
    ];
    for (const bad of cases) expect(schema.safeParse(bad).success).toBe(false);
  });

  it('không có điểm yếu: chỉ nhận danh sách rỗng', () => {
    const empty = analysisSchema([]);
    const base = { summary: 'Tốt', strengths: '', notes: [] };
    expect(empty.safeParse({ ...base, weaknesses: [] }).success).toBe(true);
    expect(
      empty.safeParse({
        ...base,
        weaknesses: [{ code: 'W1', explanation: 'x', actions: ['a', 'b'] }],
      }).success,
    ).toBe(false);
  });
});

describe('toContent', () => {
  it('đổi mã tạm về điểm yếu thật, giữ thứ tự của số liệu dù AI trả lộn thứ tự', () => {
    const stats = sampleStats();
    const pseudonyms = pseudonymsOf(stats);
    const output = fakeAnalysis(stats, pseudonyms.codes);
    const content = toContent(
      { ...output, weaknesses: [...output.weaknesses].reverse() },
      pseudonyms,
    );
    expect(content.weaknesses.map((item) => item.name)).toEqual(
      stats.weaknesses.map((item) => item.name),
    );
    expect(content.weaknesses[0]).toMatchObject({ kind: 'TOPIC', topicId: T_READING });
    expect(content.weaknesses[0].explanation).toBe(output.weaknesses[0].explanation);
  });
});

describe('ruleAdvice', () => {
  it('mỗi điểm yếu có giải thích và 3 việc; lưu ý bỏ trống, hổng nền; ghi nhận điểm mạnh', () => {
    const stats = sampleStats();
    const advice = ruleAdvice(stats);

    expect(advice.weaknesses).toHaveLength(stats.weaknesses.length);
    expect(new Set(stats.weaknesses.map((item) => item.kind))).toEqual(
      new Set(['TOPIC', 'OPEN_PART', 'CRITERION']),
    );
    for (const note of advice.weaknesses) {
      expect(note.explanation).toContain(note.name);
      expect(note.actions).toHaveLength(3);
    }
    expect(advice.weaknesses[0].explanation).toMatch(/điểm yếu nặng/);
    expect(advice.notes).toHaveLength(2);
    expect(advice.notes[0]).toMatch(/^Bạn bỏ trống 30% câu Listening/);
    expect(advice.notes[1]).toMatch(/kiến thức nền/);
    expect(advice.strengths).toContain('Part 2 – Câu hỏi Wh');
    expect(advice.summary).toMatch(
      /^Trong 90 ngày gần nhất: Listening đúng 62,5%; Reading đúng 25%/,
    );
  });

  it('không có điểm yếu, điểm mạnh: vẫn có nhận xét', () => {
    const stats = buildAbilityStats(
      abilityWindow(NOW),
      [choice({ total: 20, correct: 17 })],
      [],
      topics,
    );
    const advice = ruleAdvice(stats);
    expect(advice.weaknesses).toEqual([]);
    expect(advice.strengths).toBe('');
    expect(advice.summary).toMatch(/Chưa có mục nào dưới ngưỡng yếu/);
  });

  it('định dạng phần trăm kiểu Việt Nam', () => {
    expect(formatPercent(62.5)).toBe('62,5%');
    expect(formatPercent(null)).toBe('—');
  });
});

describe('fallbackOf', () => {
  it('đổi lỗi của cổng AI sang lý do dùng lời khuyên theo quy tắc', () => {
    expect(fallbackOf(new AppException(ErrorCode.AI_QUOTA_EXCEEDED))).toBe(
      AiAnalysisFallback.USER_QUOTA_EXCEEDED,
    );
    expect(fallbackOf(new AppException(ErrorCode.AI_UNAVAILABLE, 'hết', { resetAt: 'x' }))).toBe(
      AiAnalysisFallback.AI_BUDGET_EXHAUSTED,
    );
    expect(fallbackOf(new AppException(ErrorCode.AI_UNAVAILABLE))).toBe(
      AiAnalysisFallback.AI_ERROR,
    );
  });
});

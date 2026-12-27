import { describe, expect, it } from 'vitest';
import {
  explanationBudget,
  parseSettings,
  SETTING_DEFAULTS,
  SETTING_GROUPS,
  validateSettings,
  type ConversionPoint,
} from './settings.schema.js';

/** Lỗi khi thay bảng Listening, dạng "đường dẫn: thông báo" */
function listeningErrors(listening: ConversionPoint[]): string[] {
  const result = validateSettings('scoring', { ...SETTING_DEFAULTS.scoring, listening });
  return result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
}

const START = { raw: 0, score: 5 };
const END = { raw: 100, score: 495 };

describe('Cấu hình hệ thống', () => {
  it.each(SETTING_GROUPS)('giá trị mặc định của nhóm %s hợp lệ', (group) => {
    expect(validateSettings(group, SETTING_DEFAULTS[group]).success).toBe(true);
  });

  it('phần đã lưu đè lên mặc định; {} hoặc chưa có dòng → mặc định', () => {
    // Dữ liệu lưu trước khi có 2 thông số chấm Speaking/Writing vẫn đọc được, phần thiếu lấy mặc định
    expect(parseSettings('ai', { explainDailyLimit: 5 })).toEqual({
      dailyBudget: 1000,
      explainDailyLimit: 5,
      swGradingReservedPercent: 30,
      swGradingDailyLimit: 40,
      analysisDailyLimit: 3,
      chatDailyLimit: 30,
    });
    // Cấu hình lưu trước khi có trợ giảng: 30 tin vượt phần được dùng thì hạ xuống, giữ nguyên phần đã lưu
    expect(
      parseSettings('ai', { dailyBudget: 20, explainDailyLimit: 5, swGradingDailyLimit: 10 }),
    ).toMatchObject({ dailyBudget: 20, explainDailyLimit: 5, chatDailyLimit: 14 });
    expect(parseSettings('ai', {})).toEqual(SETTING_DEFAULTS.ai);
    expect(parseSettings('recording', undefined)).toEqual(SETTING_DEFAULTS.recording);
  });

  it('dữ liệu lưu bị hỏng → null', () => {
    expect(parseSettings('recording', { retentionDays: 'x' })).toBeNull();
    expect(parseSettings('scoring', { listening: [] })).toBeNull();
  });

  it('bảng quy đổi: mốc tăng dần, điểm không giảm, đúng khoảng và bước', () => {
    expect(listeningErrors([START, END])).toEqual([]);
    expect(listeningErrors([START, { raw: 0, score: 50 }, END])).toEqual([
      'listening.1.raw: Mốc phải lớn hơn mốc trước',
    ]);
    expect(listeningErrors([START, { raw: 40, score: 200 }, { raw: 50, score: 100 }, END])).toEqual(
      ['listening.2.score: Điểm không được thấp hơn mốc trước'],
    );
    expect(listeningErrors([START, { raw: 50, score: 252 }, END])).toEqual([
      'listening.1.score: Điểm phải là bội số của 5',
    ]);
    expect(listeningErrors([START, { raw: 50, score: 500 }, END])).toContain(
      'listening.1.score: Điểm phải từ 5 đến 495',
    );
  });

  it('bảng quy đổi: phải đủ mốc đầu, mốc cuối và số mốc', () => {
    expect(listeningErrors([{ raw: 10, score: 20 }, END])).toEqual([
      'listening.0.raw: Mốc đầu phải là 0 → 5 điểm',
    ]);
    expect(listeningErrors([START, { raw: 90, score: 480 }])).toEqual([
      'listening.1.raw: Mốc cuối phải là 100 → 495 điểm',
    ]);
    expect(listeningErrors([START])).toEqual(['listening: Bảng quy đổi cần từ 2 đến 30 mốc']);
  });

  describe('hạn mức AI', () => {
    const ai = (values: Partial<typeof SETTING_DEFAULTS.ai>) => ({
      ...SETTING_DEFAULTS.ai,
      ...values,
    });
    const errorPaths = (values: Partial<typeof SETTING_DEFAULTS.ai>) => {
      const result = validateSettings('ai', ai(values));
      return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
    };

    it('ngoài khoảng cho phép → lỗi', () => {
      expect(errorPaths({ dailyBudget: 9 })).toContain('dailyBudget');
      expect(errorPaths({ swGradingReservedPercent: 91 })).toEqual(['swGradingReservedPercent']);
      expect(errorPaths({ swGradingDailyLimit: 0 })).toEqual(['swGradingDailyLimit']);
      expect(errorPaths({ analysisDailyLimit: 0 })).toEqual(['analysisDailyLimit']);
      expect(errorPaths({ analysisDailyLimit: 51 })).toEqual(['analysisDailyLimit']);
    });

    it('lượt phân tích của một học viên không vượt phần dùng chung với giải thích đáp án', () => {
      // 40 lượt, giữ 30% → giải thích và phân tích tối đa 28 lượt
      const base = {
        dailyBudget: 40,
        explainDailyLimit: 5,
        swGradingDailyLimit: 10,
        chatDailyLimit: 20,
      };
      expect(errorPaths({ ...base, analysisDailyLimit: 28 })).toEqual([]);
      expect(errorPaths({ ...base, analysisDailyLimit: 29 })).toEqual(['analysisDailyLimit']);
    });

    it('số tin hỏi trợ giảng: trong khoảng 1–500 và không vượt phần dùng chung', () => {
      expect(errorPaths({ chatDailyLimit: 0 })).toEqual(['chatDailyLimit']);
      expect(errorPaths({ chatDailyLimit: 501 })).toEqual(['chatDailyLimit']);
      const base = { dailyBudget: 100, explainDailyLimit: 5 };
      expect(errorPaths({ ...base, chatDailyLimit: 70 })).toEqual([]);
      expect(errorPaths({ ...base, chatDailyLimit: 71 })).toEqual(['chatDailyLimit']);
    });

    it('lượt giải thích của một học viên không vượt phần không giữ cho chấm Speaking/Writing', () => {
      // 100 lượt, giữ 30% → giải thích tối đa 70 lượt
      const base = { dailyBudget: 100, swGradingReservedPercent: 30, swGradingDailyLimit: 10 };
      expect(errorPaths({ ...base, explainDailyLimit: 70 })).toEqual([]);
      expect(errorPaths({ ...base, explainDailyLimit: 71 })).toEqual(['explainDailyLimit']);
      expect(errorPaths({ ...base, swGradingReservedPercent: 0, explainDailyLimit: 100 })).toEqual(
        [],
      );
    });

    it('số câu chấm của một học viên không vượt tổng lượt mỗi ngày', () => {
      expect(
        errorPaths({
          dailyBudget: 20,
          explainDailyLimit: 5,
          swGradingDailyLimit: 21,
          chatDailyLimit: 5,
        }),
      ).toEqual(['swGradingDailyLimit']);
    });

    it('trần giải thích tính bằng số nguyên, làm tròn xuống', () => {
      expect(explanationBudget({ dailyBudget: 1000, swGradingReservedPercent: 30 })).toBe(700);
      expect(explanationBudget({ dailyBudget: 15, swGradingReservedPercent: 29 })).toBe(10);
      expect(explanationBudget({ dailyBudget: 10, swGradingReservedPercent: 0 })).toBe(10);
    });
  });

  it('số ngày giữ ghi âm chỉ từ 7 đến 30', () => {
    const valid = (retentionDays: number) =>
      validateSettings('recording', { retentionDays }).success;
    expect([6, 7, 30, 31].map(valid)).toEqual([false, true, true, false]);
  });
});

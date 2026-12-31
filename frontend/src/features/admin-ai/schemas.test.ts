import { describe, expect, it } from 'vitest';
import type { AiRanges } from '@/api/generated';
import { aiSchema, explanationCap, toAiDto, toAiForm, type AiForm } from './schemas';

const RANGES: AiRanges = {
  dailyBudget: { min: 10, max: 100_000 },
  explainDailyLimit: { min: 1, max: 1000 },
  swGradingReservedPercent: { min: 0, max: 90 },
  swGradingDailyLimit: { min: 1, max: 500 },
  analysisDailyLimit: { min: 1, max: 50 },
  chatDailyLimit: { min: 1, max: 500 },
};

const VALID: AiForm = {
  dailyBudget: '1000',
  swGradingReservedPercent: '30',
  explainDailyLimit: '20',
  swGradingDailyLimit: '40',
  analysisDailyLimit: '3',
  chatDailyLimit: '30',
};

/** Thông báo lỗi theo ô, để so khớp gọn */
function errorsOf(values: AiForm) {
  const result = aiSchema(RANGES).safeParse(values);
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
  );
}

describe('explanationCap', () => {
  it('trần giải thích là phần không giữ cho chấm Speaking/Writing, làm tròn xuống', () => {
    expect(explanationCap({ dailyBudget: '1000', swGradingReservedPercent: '30' })).toBe(700);
    expect(explanationCap({ dailyBudget: '15', swGradingReservedPercent: '30' })).toBe(10);
    expect(explanationCap({ dailyBudget: '1000', swGradingReservedPercent: '0' })).toBe(1000);
  });

  it('ô chưa hợp lệ thì chưa tính được', () => {
    expect(explanationCap({ dailyBudget: '', swGradingReservedPercent: '30' })).toBeNull();
    expect(explanationCap({ dailyBudget: '1000', swGradingReservedPercent: '3,5' })).toBeNull();
  });
});

describe('aiSchema', () => {
  it('nhận cấu hình hợp lệ', () => {
    expect(errorsOf(VALID)).toEqual({});
  });

  it('ô trống, số lẻ, ngoài khoảng báo đúng ô', () => {
    const errors = errorsOf({
      ...VALID,
      dailyBudget: '',
      swGradingReservedPercent: '95',
      swGradingDailyLimit: '1.5',
    });
    expect(errors.dailyBudget).toBe('Nhập một số nguyên');
    expect(errors.swGradingReservedPercent).toBe('Từ 0 đến 90');
    expect(errors.swGradingDailyLimit).toBe('Nhập một số nguyên');
  });

  it('lượt giải thích mỗi học viên không vượt phần dành cho giải thích', () => {
    const errors = errorsOf({
      ...VALID,
      dailyBudget: '100',
      swGradingReservedPercent: '90',
      explainDailyLimit: '11',
      chatDailyLimit: '10',
    });
    expect(errors.explainDailyLimit).toBe(
      'Không được lớn hơn phần dành cho giải thích đáp án (10 lượt)',
    );
    expect(
      errorsOf({
        ...VALID,
        dailyBudget: '100',
        swGradingReservedPercent: '90',
        explainDailyLimit: '10',
        chatDailyLimit: '10',
      }),
    ).toEqual({});
  });

  it('lượt phân tích mỗi học viên ngoài khoảng hoặc vượt phần dùng chung với giải thích báo lỗi', () => {
    expect(errorsOf({ ...VALID, analysisDailyLimit: '51' }).analysisDailyLimit).toBe('Từ 1 đến 50');
    const errors = errorsOf({
      ...VALID,
      dailyBudget: '100',
      swGradingReservedPercent: '90',
      explainDailyLimit: '5',
      analysisDailyLimit: '11',
      chatDailyLimit: '10',
    });
    expect(errors).toEqual({
      analysisDailyLimit:
        'Không được lớn hơn phần dành cho giải thích, phân tích và trợ giảng (10 lượt)',
    });
  });

  it('số tin hỏi trợ giảng ngoài khoảng hoặc vượt phần dùng chung báo lỗi', () => {
    expect(errorsOf({ ...VALID, chatDailyLimit: '501' }).chatDailyLimit).toBe('Từ 1 đến 500');
    expect(errorsOf({ ...VALID, dailyBudget: '40' }).chatDailyLimit).toBe(
      'Không được lớn hơn phần dành cho giải thích, phân tích và trợ giảng (28 lượt)',
    );
  });

  it('số câu chấm mỗi học viên không vượt tổng lượt mỗi ngày', () => {
    const errors = errorsOf({ ...VALID, dailyBudget: '30', explainDailyLimit: '5' });
    expect(errors.swGradingDailyLimit).toBe('Không được lớn hơn tổng lượt AI mỗi ngày');
  });
});

describe('toAiForm / toAiDto', () => {
  it('đổi qua lại giữ nguyên giá trị', () => {
    const dto = {
      dailyBudget: 1000,
      swGradingReservedPercent: 30,
      explainDailyLimit: 20,
      swGradingDailyLimit: 40,
      analysisDailyLimit: 3,
      chatDailyLimit: 30,
    };
    expect(toAiForm(dto)).toEqual(VALID);
    expect(toAiDto(toAiForm(dto))).toEqual(dto);
  });
});

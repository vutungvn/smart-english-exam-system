import * as z from 'zod';
import type { AiRanges, AiSettingsDto, SettingRange } from '@/api/generated';
import { rangeHint } from '@/features/admin-settings/labels';

// Luật khớp settings.schema.ts ở backend; khoảng hợp lệ lấy từ API nên không viết cứng ở đây.
// Ô số giữ dạng chuỗi để ô trống không thành NaN

const isInteger = (value: string) => /^\d+$/.test(value.trim());

function integerInRange(range: SettingRange) {
  return z
    .string()
    .refine(isInteger, 'Nhập một số nguyên')
    .refine(
      (value) => !isInteger(value) || (Number(value) >= range.min && Number(value) <= range.max),
      rangeHint(range),
    );
}

export interface AiForm {
  dailyBudget: string;
  swGradingReservedPercent: string;
  explainDailyLimit: string;
  swGradingDailyLimit: string;
  analysisDailyLimit: string;
}

export const toAiForm = (values: AiSettingsDto): AiForm => ({
  dailyBudget: String(values.dailyBudget),
  swGradingReservedPercent: String(values.swGradingReservedPercent),
  explainDailyLimit: String(values.explainDailyLimit),
  swGradingDailyLimit: String(values.swGradingDailyLimit),
  analysisDailyLimit: String(values.analysisDailyLimit),
});

export const toAiDto = (values: AiForm): AiSettingsDto => ({
  dailyBudget: Number(values.dailyBudget),
  swGradingReservedPercent: Number(values.swGradingReservedPercent),
  explainDailyLimit: Number(values.explainDailyLimit),
  swGradingDailyLimit: Number(values.swGradingDailyLimit),
  analysisDailyLimit: Number(values.analysisDailyLimit),
});

/**
 * Trần lượt giải thích đáp án và phân tích năng lực mỗi ngày: phần không giữ cho chấm Speaking/Writing. Nhân trước rồi
 * chia như backend để không lệch do số thực. null khi ô nhập chưa hợp lệ
 */
export function explanationCap(values: Pick<AiForm, 'dailyBudget' | 'swGradingReservedPercent'>) {
  if (!isInteger(values.dailyBudget) || !isInteger(values.swGradingReservedPercent)) return null;
  const budget = Number(values.dailyBudget);
  return Math.floor((budget * (100 - Number(values.swGradingReservedPercent))) / 100);
}

export function aiSchema(ranges: AiRanges) {
  return z
    .object({
      dailyBudget: integerInRange(ranges.dailyBudget),
      swGradingReservedPercent: integerInRange(ranges.swGradingReservedPercent),
      explainDailyLimit: integerInRange(ranges.explainDailyLimit),
      swGradingDailyLimit: integerInRange(ranges.swGradingDailyLimit),
      analysisDailyLimit: integerInRange(ranges.analysisDailyLimit),
    })
    .superRefine((values, ctx) => {
      const cap = explanationCap(values);
      if (
        cap !== null &&
        isInteger(values.explainDailyLimit) &&
        Number(values.explainDailyLimit) > cap
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['explainDailyLimit'],
          message: `Không được lớn hơn phần dành cho giải thích đáp án (${cap} lượt)`,
        });
      }
      // Phân tích năng lực dùng chung phần đó với giải thích đáp án
      if (
        cap !== null &&
        isInteger(values.analysisDailyLimit) &&
        Number(values.analysisDailyLimit) > cap
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['analysisDailyLimit'],
          message: `Không được lớn hơn phần dành cho giải thích và phân tích (${cap} lượt)`,
        });
      }
      // Zod 4 vẫn chạy superRefine khi ô khác đang sai: chỉ so khi cả hai ô là số nguyên
      if (
        isInteger(values.dailyBudget) &&
        isInteger(values.swGradingDailyLimit) &&
        Number(values.swGradingDailyLimit) > Number(values.dailyBudget)
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['swGradingDailyLimit'],
          message: 'Không được lớn hơn tổng lượt AI mỗi ngày',
        });
      }
    });
}

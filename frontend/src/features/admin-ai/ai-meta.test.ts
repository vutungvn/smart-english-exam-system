import { describe, expect, it } from 'vitest';
import { formatLatency, formatResetTime, usedPercent } from './ai-meta';

describe('ai-meta', () => {
  it('formatLatency: dưới 1 giây ghi ms, từ 1 giây ghi giây một chữ số lẻ', () => {
    expect(formatLatency(null)).toBe('—');
    expect(formatLatency(850)).toBe('850 ms');
    expect(formatLatency(2140)).toBe('2,1 giây');
  });

  it('formatResetTime: giờ làm mới theo giờ Việt Nam', () => {
    // 0h giờ Thái Bình Dương mùa hè (UTC-7) = 07:00 UTC = 14:00 giờ VN
    expect(formatResetTime('2026-07-02T07:00:00.000Z')).toBe('14:00');
    // Mùa đông (UTC-8) = 08:00 UTC = 15:00 giờ VN
    expect(formatResetTime('2026-12-10T08:00:00.000Z')).toBe('15:00');
  });

  it('usedPercent: có thể vượt 100 khi vừa hạ hạn mức, hạn mức 0 thì là 0', () => {
    expect(usedPercent(800, 1000)).toBe(80);
    expect(usedPercent(120, 100)).toBe(120);
    expect(usedPercent(5, 0)).toBe(0);
  });
});

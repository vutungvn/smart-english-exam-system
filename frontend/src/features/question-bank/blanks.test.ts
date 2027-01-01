import { describe, expect, it } from 'vitest';
import { blankDirection } from './blanks';

describe('blankDirection', () => {
  it.each([
    ['Chọn phương án phù hợp nhất cho chỗ trống [1].', 'Choose the best option for blank [1].'],
    ['Chọn câu phù hợp nhất để điền vào chỗ trống [2].', 'Choose the best sentence for blank [2].'],
    ['Chỗ trống [2]', 'Choose the best option for blank [2].'],
    ['Which word fits [1]?', 'Which word fits [1]?'],
  ])('%s → %s', (content, expected) => {
    expect(blankDirection(content)).toBe(expected);
  });
});

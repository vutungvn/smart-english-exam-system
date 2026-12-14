import { describe, expect, it } from 'vitest';
import { getInitials } from './user-display';

describe('getInitials', () => {
  it.each([
    ['Nguyễn Minh Anh', 'MA'],
    ['  trần   bình  ', 'TB'],
    ['Lan', 'L'],
  ])('%s → %s', (fullName, expected) => {
    expect(getInitials(fullName)).toBe(expected);
  });
});

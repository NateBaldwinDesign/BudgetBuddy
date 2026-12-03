import { describe, expect, it } from 'vitest';
import { validateWarningLevels } from './validateWarningLevels';

describe('validateWarningLevels', () => {
  it.each([
    [{ info: 75, caution: 90, danger: 98 }, null],
    [{ info: 75, caution: 75, danger: 98 }, 'Each level should be higher than the one before'],
    [{ info: 0, caution: 90, danger: 98 }, 'Use whole numbers from 1 to 100'],
    [{ info: 75, caution: 90, danger: 101 }, 'Use whole numbers from 1 to 100'],
    [{ info: 75.5, caution: 90, danger: 98 }, 'Use whole numbers from 1 to 100'],
  ])('%o → %s', (levels, expected) => {
    expect(validateWarningLevels(levels)).toBe(expected);
  });
});

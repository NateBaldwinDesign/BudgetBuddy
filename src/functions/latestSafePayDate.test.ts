import { describe, expect, it } from 'vitest';
import { latestSafePayDate } from './latestSafePayDate';

describe('latestSafePayDate', () => {
  it.each([
    ['2026-12-05', 0, '2026-12-05'],
    ['2026-12-05', 10, '2026-12-15'],
    ['2026-12-28', 5, '2027-01-02'],
    ['2028-02-25', 5, '2028-03-01'],
  ])('due %s with %i grace days → %s', (dueDate, graceDays, expected) => {
    expect(latestSafePayDate(dueDate, graceDays)).toBe(expected);
  });
});

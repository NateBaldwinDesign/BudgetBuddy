import { describe, expect, it } from 'vitest';
import { addDays, comparePlainDates, fromPlainDate, isPlainDate, toPlainDate } from './plainDate';

describe('plainDate helpers', () => {
  it.each([
    ['2026-12-04', 14, '2026-12-18'],
    ['2026-12-25', 14, '2027-01-08'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-03-08', 1, '2026-03-09'],
    ['2026-12-04', -1, '2026-12-03'],
  ])('addDays(%s, %i) → %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });

  it.each([
    ['2026-12-04', '2026-12-05', -1],
    ['2026-12-05', '2026-12-04', 1],
    ['2026-12-04', '2026-12-04', 0],
  ])('comparePlainDates(%s, %s) → %i', (first, second, expected) => {
    expect(comparePlainDates(first, second)).toBe(expected);
  });

  it('converts to and from local Date objects without shifting the day', () => {
    const date = fromPlainDate('2026-12-04');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(4);
    expect(toPlainDate(date)).toBe('2026-12-04');
  });

  it.each([
    ['2026-12-04', true],
    ['2027-02-29', false],
    ['2026-13-01', false],
    ['2026-1-4', false],
    ['', false],
  ])('isPlainDate(%j) → %s', (value, expected) => {
    expect(isPlainDate(value)).toBe(expected);
  });
});

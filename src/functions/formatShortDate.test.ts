import { describe, expect, it } from 'vitest';
import { formatDateRange, formatMonthYear, formatShortDate } from './formatShortDate';

describe('formatShortDate', () => {
  it('shows month and day', () => {
    expect(formatShortDate('2026-12-04')).toBe('Dec 4');
  });
});

describe('formatDateRange', () => {
  it('leaves out the year within one year', () => {
    expect(formatDateRange('2026-12-04', '2026-12-17')).toBe('Dec 4 – Dec 17');
  });
  it('adds years when crossing into a new year', () => {
    expect(formatDateRange('2026-12-18', '2026-12-31')).toBe('Dec 18 – Dec 31');
    expect(formatDateRange('2027-12-24', '2028-01-06')).toBe('Dec 24, 2027 – Jan 6, 2028');
  });
});

describe('formatMonthYear', () => {
  it('shows the month and year', () => {
    expect(formatMonthYear('2029-03-10')).toBe('Mar 2029');
  });
});

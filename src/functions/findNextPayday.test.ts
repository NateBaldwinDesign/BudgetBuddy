import { describe, expect, it } from 'vitest';
import { findNextPayday } from './findNextPayday';

describe('findNextPayday', () => {
  it.each([
    ['2026-11-20', '2026-12-04'],
    ['2026-12-04', '2026-12-04'],
    ['2026-12-05', '2026-12-18'],
    ['2026-12-18', '2026-12-18'],
    ['2027-01-02', '2027-01-15'],
  ])('today %s → %s', (today, expected) => {
    expect(findNextPayday('2026-12-04', today)).toBe(expected);
  });
});

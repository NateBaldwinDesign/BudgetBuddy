import { describe, expect, it } from 'vitest';
import { describeMiniBudgetWindow } from './describeMiniBudgetWindow';

describe('describeMiniBudgetWindow', () => {
  it.each([
    ['2026-12-01', '2026-12-24', 'Dec 1 – Dec 24'],
    ['2026-12-20', '2027-01-03', 'Dec 20, 2026 – Jan 3, 2027'],
    ['2026-12-01', null, 'From Dec 1'],
    [null, '2026-12-24', 'Until Dec 24'],
    [null, null, 'Any time'],
  ] as const)('%s to %s → %s', (startDate, endDate, expected) => {
    expect(describeMiniBudgetWindow(startDate, endDate)).toBe(expected);
  });
});

import { describe, expect, it } from 'vitest';
import { getLimitStatus } from './getLimitStatus';

const levels = { info: 75, caution: 90, danger: 98 };

describe('getLimitStatus', () => {
  it.each([
    [0, 'ok'],
    [7490, 'ok'],
    [7500, 'info'],
    [8990, 'info'],
    [9000, 'caution'],
    [9790, 'caution'],
    [9800, 'danger'],
    [12000, 'danger'],
  ] as const)('spending %i of $100.00 is %s', (used, status) => {
    expect(getLimitStatus(used, 10000, levels)).toBe(status);
  });

  it('treats any spending against a $0 limit as at the limit', () => {
    expect(getLimitStatus(0, 0, levels)).toBe('ok');
    expect(getLimitStatus(1, 0, levels)).toBe('danger');
  });
});

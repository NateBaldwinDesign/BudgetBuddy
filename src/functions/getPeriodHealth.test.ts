import { describe, expect, it } from 'vitest';
import { getPeriodHealth, type PeriodHealthInput } from './getPeriodHealth';

const calm: PeriodHealthInput = {
  incomeCents: 300000,
  freeToSpendCents: 100000,
  limits: [{ categoryName: 'Groceries', status: 'info' }],
  overdue: [],
};

describe('getPeriodHealth', () => {
  it('is on track when nothing needs attention', () => {
    expect(getPeriodHealth(calm)).toEqual({ level: 'onTrack', reasons: [] });
  });

  it.each([
    [
      'a limit is getting close',
      { limits: [{ categoryName: 'Gas', status: 'caution' as const }] },
      'Gas is getting close to its limit',
    ],
    [
      'a bill is in its grace period',
      { overdue: [{ name: 'Water', payBy: '2026-12-13', isPastGrace: false }] },
      'Water is past due. Pay by Dec 13 to stay safe',
    ],
    [
      'free money is under 10% of income',
      { freeToSpendCents: 29999 },
      'Only $299.99 free to spend',
    ],
  ])('watches when %s', (_label, change, reason) => {
    expect(getPeriodHealth({ ...calm, ...change })).toEqual({ level: 'watch', reasons: [reason] });
  });

  it.each([
    [
      'free money is below zero',
      { freeToSpendCents: -2500 },
      'Planned spending is $25.00 more than what’s coming in',
    ],
    [
      'a limit is used up',
      { limits: [{ categoryName: 'Groceries', status: 'danger' as const }] },
      'Groceries is at or over its limit',
    ],
    [
      'a bill is past its grace period',
      { overdue: [{ name: 'Phone', payBy: '2026-12-01', isPastGrace: true }] },
      'Phone is late',
    ],
  ])('is in the danger zone when %s', (_label, change, reason) => {
    expect(getPeriodHealth({ ...calm, ...change })).toEqual({ level: 'danger', reasons: [reason] });
  });

  it('lists danger reasons before watch reasons', () => {
    const result = getPeriodHealth({
      ...calm,
      limits: [
        { categoryName: 'Gas', status: 'caution' },
        { categoryName: 'Groceries', status: 'danger' },
      ],
    });
    expect(result.reasons).toEqual([
      'Groceries is at or over its limit',
      'Gas is getting close to its limit',
    ]);
  });

  it('doesn’t warn about free money when there’s no income yet', () => {
    expect(getPeriodHealth({ ...calm, incomeCents: 0, freeToSpendCents: 0 }).level).toBe('onTrack');
  });
});

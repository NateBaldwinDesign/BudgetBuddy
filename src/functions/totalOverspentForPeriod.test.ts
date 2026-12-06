import { describe, expect, it } from 'vitest';
import { totalOverspentForPeriod } from './totalOverspentForPeriod';

const limit = (allowanceId: string, amountCents: number, periodId: string | null = null) => ({
  allowanceId,
  amountCents,
  periodId,
  deleted: false,
});
const purchase = (
  allowanceId: string | null,
  amountCents: number,
  extra: { periodId?: string; deleted?: boolean } = {},
) => ({
  allowanceId,
  amountCents,
  periodId: extra.periodId ?? 'p1',
  deleted: extra.deleted ?? false,
});

describe('totalOverspentForPeriod', () => {
  it.each([
    ['a $0 allowance', [limit('business', 0)], [purchase('business', 16300)], 16300],
    ['spending under the limit', [limit('food', 50000)], [purchase('food', 20000)], 0],
    ['spending over the limit', [limit('food', 50000)], [purchase('food', 62000)], 12000],
    ['an allowance with no limit', [], [purchase('gifts', 4000)], 4000],
    ['spending with no allowance', [], [purchase(null, 4000)], 0],
    [
      'another paycheck’s spending',
      [limit('food', 0)],
      [purchase('food', 4000, { periodId: 'p2' })],
      0,
    ],
    ['removed purchases', [limit('food', 0)], [purchase('food', 4000, { deleted: true })], 0],
    [
      'this paycheck’s own limit',
      [limit('food', 0), limit('food', 10000, 'p1')],
      [purchase('food', 12000)],
      2000,
    ],
  ])('%s', (_label, limits, purchases, expected) => {
    expect(totalOverspentForPeriod(limits, purchases, 'p1')).toBe(expected);
  });

  it('doesn’t let one allowance’s leftover cover another’s overspending', () => {
    expect(
      totalOverspentForPeriod(
        [limit('food', 50000), limit('business', 0)],
        [purchase('food', 10000), purchase('business', 16300)],
        'p1',
      ),
    ).toBe(16300);
  });
});

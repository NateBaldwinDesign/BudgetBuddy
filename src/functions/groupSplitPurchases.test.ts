import { describe, expect, it } from 'vitest';
import { groupSplitPurchases } from './groupSplitPurchases';

const part = (id: string, amountCents: number, splitId: string | null = null) => ({
  id,
  amountCents,
  splitId,
});

describe('groupSplitPurchases', () => {
  it('shows a split purchase once, with its total and number of parts, in first-part order', () => {
    expect(
      groupSplitPurchases([
        part('a', 500),
        part('b', 6000, 's1'),
        part('c', 1200),
        part('d', 4000, 's1'),
      ]),
    ).toEqual([
      { purchase: part('a', 500), totalCents: 500, partIds: ['a'] },
      { purchase: part('b', 6000, 's1'), totalCents: 10000, partIds: ['b', 'd'] },
      { purchase: part('c', 1200), totalCents: 1200, partIds: ['c'] },
    ]);
  });
});

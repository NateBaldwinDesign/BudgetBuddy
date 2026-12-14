import { describe, expect, it } from 'vitest';
import { withoutMiniBudgetPurchases } from './withoutMiniBudgetPurchases';

describe('withoutMiniBudgetPurchases', () => {
  it('leaves out purchases from mini budgets, keeping regular and unassigned ones', () => {
    const allowances = [
      { id: 'food', kind: 'regular' as const },
      { id: 'xmas', kind: 'miniBudget' as const },
    ];
    const purchases = [
      { id: 'a', allowanceId: 'food' },
      { id: 'b', allowanceId: 'xmas' },
      { id: 'c', allowanceId: null },
      { id: 'd', allowanceId: 'gone' },
    ];
    expect(withoutMiniBudgetPurchases(purchases, allowances).map((p) => p.id)).toEqual([
      'a',
      'c',
      'd',
    ]);
  });
});

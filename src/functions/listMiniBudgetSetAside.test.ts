import { describe, expect, it } from 'vitest';
import { listMiniBudgetSetAside } from './listMiniBudgetSetAside';

const budget = (id: string, name: string, deleted = false) => ({ id, name, deleted });
const fund = (
  allowanceId: string,
  amountCents: number,
  extra: { periodId?: string | null; source?: 'paycheck' | 'savings'; deleted?: boolean } = {},
) => ({
  allowanceId,
  amountCents,
  source: extra.source ?? 'paycheck',
  periodId: extra.periodId === undefined ? 'p1' : extra.periodId,
  deleted: extra.deleted ?? false,
});

describe('listMiniBudgetSetAside', () => {
  it('lists each mini budget this paycheck funds, by name', () => {
    expect(
      listMiniBudgetSetAside(
        [fund('a', 20000), fund('b', 5000), fund('a', 9900, { periodId: 'p2' })],
        [budget('a', 'Christmas'), budget('b', 'Vacation')],
        'p1',
      ),
    ).toEqual([
      { allowanceId: 'a', name: 'Christmas', cents: 20000 },
      { allowanceId: 'b', name: 'Vacation', cents: 5000 },
    ]);
  });

  it('skips savings pulls, removed money, and removed mini budgets', () => {
    expect(
      listMiniBudgetSetAside(
        [
          fund('a', 100, { source: 'savings', periodId: null }),
          fund('a', 200, { deleted: true }),
          fund('b', 300),
        ],
        [budget('a', 'Christmas'), budget('b', 'Vacation', true)],
        'p1',
      ),
    ).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { listPaycheckTasks, type PaycheckTaskSources } from './listPaycheckTasks';

const sources: PaycheckTaskSources = {
  periodId: 'current',
  currentPeriodId: 'current',
  today: '2026-12-20',
  income: [],
  bills: [],
  savings: [],
  funding: [],
  autoPayItemIds: new Set(['automatic']),
};

describe('listPaycheckTasks', () => {
  it('includes future expected income but not received, negative, deleted, or other-period income', () => {
    const entry = {
      id: 'bonus',
      periodId: 'current',
      name: 'Bonus',
      date: '2026-12-24',
      expectedCents: 11200,
      actualCents: null,
      isReceived: false,
      deleted: false,
    };
    expect(
      listPaycheckTasks({
        ...sources,
        income: [
          entry,
          { ...entry, id: 'received', isReceived: true },
          { ...entry, id: 'negative', expectedCents: -100 },
          { ...entry, id: 'deleted', deleted: true },
          { ...entry, id: 'other', periodId: 'other' },
        ],
      }),
    ).toEqual([expect.objectContaining({ id: 'bonus', kind: 'income', amountCents: 11200 })]);
  });

  it('uses the actual due date, excluding automatic and future bills', () => {
    const bill = {
      id: 'bill',
      itemId: 'manual',
      periodId: 'current',
      name: 'Power',
      dueDate: '2026-12-20',
      plannedAmountCents: 5000,
      actualAmountCents: null,
      isPaid: false,
      deleted: false,
    };
    expect(
      listPaycheckTasks({
        ...sources,
        bills: [
          bill,
          { ...bill, id: 'future', dueDate: '2026-12-21' },
          { ...bill, id: 'auto', itemId: 'automatic' },
          { ...bill, id: 'paid', isPaid: true },
        ],
      }),
    ).toEqual([expect.objectContaining({ id: 'bill', kind: 'bill' })]);
  });

  it('keeps already-transferred money out of pending amounts and legacy uncertainty separate', () => {
    expect(
      listPaycheckTasks({
        ...sources,
        savings: [{ id: 'saving', name: 'Trip', date: '2026-12-20', pendingCents: 1000 }],
        funding: [
          {
            id: 'fund',
            periodId: 'current',
            name: 'Holiday',
            source: 'paycheck',
            amountCents: 3000,
            transferStatus: 'planned',
            transferredCents: 2000,
            deleted: false,
          },
          {
            id: 'unknown',
            periodId: 'current',
            name: 'Legacy',
            source: 'paycheck',
            amountCents: 2000,
            transferStatus: 'untracked',
            deleted: false,
          },
          {
            id: 'checking',
            periodId: 'current',
            name: 'Checking',
            source: 'paycheck',
            amountCents: 2000,
            transferStatus: 'notNeeded',
            deleted: false,
          },
        ],
      }),
    ).toEqual([
      expect.objectContaining({ id: 'saving', kind: 'savings', amountCents: 1000 }),
      expect.objectContaining({ id: 'fund', kind: 'funding', amountCents: 1000 }),
      expect.objectContaining({ id: 'unknown', kind: 'checkFunding', amountCents: 2000 }),
    ]);
  });

  it('does not turn old untracked funding into an earlier task', () => {
    expect(
      listPaycheckTasks({
        ...sources,
        periodId: 'old',
        funding: [
          {
            id: 'old',
            periodId: 'old',
            name: 'Legacy',
            source: 'paycheck',
            amountCents: 2000,
            transferStatus: 'untracked',
            deleted: false,
          },
        ],
      }),
    ).toEqual([]);
  });
});

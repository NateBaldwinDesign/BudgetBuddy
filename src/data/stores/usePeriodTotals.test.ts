import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useIncomeEntriesStore,
  useSpendingLimitsStore,
} from './entityStores';
import { usePeriodTotals } from './usePeriodTotals';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const occurrence = (id: string, itemId: string, plannedAmountCents: number, periodId = 'p1') => ({
  ...meta,
  id,
  itemId,
  itemKind: 'bill' as const,
  name: id,
  categoryId: 'cat',
  dueDate: '2026-12-10',
  originalDueDate: '2026-12-10',
  periodId,
  plannedAmountCents,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  plannedPayoff: false,
  notes: '',
});

describe('usePeriodTotals', () => {
  beforeEach(() => {
    useIncomeEntriesStore.setState({
      byId: {
        pay: {
          ...meta,
          id: 'pay',
          sourceId: null,
          source: 'paycheck',
          name: 'Paycheck',
          date: '2026-12-04',
          periodId: 'p1',
          expectedCents: 100000,
          actualCents: null,
          isReceived: false,
          notes: '',
        },
      },
    });
    useBillsStore.setState({
      byId: {
        gift: {
          ...meta,
          id: 'gift',
          name: 'Gift',
          type: 'plannedExpense',
          categoryId: 'cat',
          amountKind: 'fixed',
          amountCents: 5000,
          autoPay: false,
          graceDays: 0,
          schedule: { kind: 'once', date: '2026-12-10' },
          endDate: null,
          notes: '',
          active: true,
          paymentUrl: '',
        },
      },
    });
    useBillOccurrencesStore.setState({
      byId: {
        net: occurrence('net', 'net', 7500),
        gift: occurrence('gift', 'gift', 5000),
        other: occurrence('other', 'net', 9999, 'p2'),
      },
    });
    useSpendingLimitsStore.setState({
      byId: {
        food: { ...meta, id: 'food', allowanceId: 'food', amountCents: 40000, periodId: null },
      },
    });
  });

  it('totals one pay period from the saved data', () => {
    const { result } = renderHook(() => usePeriodTotals('p1'));
    expect(result.current).toMatchObject({
      incomeIn: 100000,
      billsPlanned: 7500,
      plannedExpenses: 5000,
      limitsTotal: 40000,
      leftAfterBills: 87500,
      freeToSpend: 47500,
    });
  });
});

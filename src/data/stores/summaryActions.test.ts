import { beforeEach, describe, expect, it } from 'vitest';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useCategoriesStore,
  useDebtsStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from './entityStores';
import { buildCurrentSummaryRows } from './summaryActions';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

describe('buildCurrentSummaryRows', () => {
  beforeEach(() => {
    usePayPeriodsStore.setState({
      byId: {
        'pay-2026-12-04': {
          ...meta,
          id: 'pay-2026-12-04',
          startDate: '2026-12-04',
          endDate: '2026-12-17',
          leftoverChoice: null,
          leftoverAmountCents: null,
          carryoverCents: null,
          balanceCorrectionCents: null,
          status: 'open',
        },
      },
    });
    useCategoriesStore.setState({
      byId: {
        'cat-cell': {
          ...meta,
          id: 'cat-cell',
          name: 'Cellphones',
          archived: false,
        },
      },
    });
    useBillsStore.setState({
      byId: { phone: { ...meta, id: 'phone', autoPay: true } as never },
    });
    useDebtsStore.setState({ byId: {} });
    useBillOccurrencesStore.setState({
      byId: {
        o1: {
          ...meta,
          id: 'o1',
          itemId: 'phone',
          itemKind: 'bill',
          name: 'Phone',
          categoryId: 'cat-cell',
          dueDate: '2026-12-10',
          originalDueDate: '2026-12-10',
          periodId: 'pay-2026-12-04',
          plannedAmountCents: 9000,
          actualAmountCents: null,
          isPaid: false,
          paidDate: null,
          paidBy: null,
          locked: false,
          plannedPayoff: false,
          notes: '',
        },
        gone: { ...meta, id: 'gone', deleted: true } as never,
      },
    });
    useIncomeEntriesStore.setState({ byId: {} });
    useSpendingLimitsStore.setState({ byId: {} });
    usePurchasesStore.setState({ byId: {} });
  });

  it('describes the pay period that contains today', () => {
    const rows = buildCurrentSummaryRows('2026-12-08');
    expect(rows?.[0]).toEqual(['Pay period Dec 4 – Dec 17']);
    expect(rows).toContainEqual(['Dec 10', 'Yes', '$90.00', 'Phone', 'Cellphones', 'Not paid']);
  });

  it('has nothing to write when no pay period covers today', () => {
    expect(buildCurrentSummaryRows('2027-03-01')).toBeNull();
  });
});

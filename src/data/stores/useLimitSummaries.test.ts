import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  useAllowancesStore,
  usePurchasesStore,
  useSettingsStore,
  useSpendingLimitsStore,
} from './entityStores';
import { useLimitSummaries } from './useLimitSummaries';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

describe('useLimitSummaries', () => {
  beforeEach(() => {
    useSettingsStore.setState({ byId: {} });
    useAllowancesStore.setState({
      byId: {
        gas: {
          ...meta,
          id: 'gas',
          name: 'Gas',
          categoryId: null,
          flexible: false,
          frequency: 'paycheck',
          monthPaycheck: 'split',
          kind: 'regular',
          startDate: null,
          endDate: null,
          otherMoneyCents: 0,
          splitMode: 'dollars',
          archived: false,
        },
      },
    });
    useSpendingLimitsStore.setState({
      byId: { l1: { ...meta, id: 'l1', allowanceId: 'gas', periodId: null, amountCents: 10000 } },
    });
    usePurchasesStore.setState({
      byId: {
        b1: {
          ...meta,
          id: 'b1',
          allowanceId: 'gas',
          periodId: 'p1',
          amountCents: 9000,
          date: '2026-12-05',
          note: '',
          enteredBy: 'nate@example.com',
          miniBudgetLineId: null,
          merchant: '',
          splitId: null,
        },
      },
    });
  });

  it('adds each limit’s warning status using our warning levels', () => {
    const { result } = renderHook(() => useLimitSummaries('p1'));
    expect(result.current).toEqual([
      {
        summary: { allowanceId: 'gas', allowanceName: 'Gas', limitCents: 10000, usedCents: 9000 },
        status: 'caution',
      },
    ]);
  });

  it('leaves out mini budgets, which are tracked on their own page', () => {
    const gas = useAllowancesStore.getState().byId.gas;
    const b1 = usePurchasesStore.getState().byId.b1;
    if (!gas || !b1) throw new Error('missing fixtures');
    useAllowancesStore.setState({
      byId: { gas, xmas: { ...gas, id: 'xmas', name: 'Christmas', kind: 'miniBudget' } },
    });
    usePurchasesStore.setState({ byId: { b1, b2: { ...b1, id: 'b2', allowanceId: 'xmas' } } });
    const { result } = renderHook(() => useLimitSummaries('p1'));
    expect(result.current.map(({ summary }) => summary.allowanceName)).toEqual(['Gas']);
  });
});

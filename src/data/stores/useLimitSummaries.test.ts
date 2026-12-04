import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  useCategoriesStore,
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
    useCategoriesStore.setState({
      byId: { gas: { ...meta, id: 'gas', name: 'Gas', archived: false, flexible: false } },
    });
    useSpendingLimitsStore.setState({
      byId: { l1: { ...meta, id: 'l1', categoryId: 'gas', periodId: null, amountCents: 10000 } },
    });
    usePurchasesStore.setState({
      byId: {
        b1: {
          ...meta,
          id: 'b1',
          categoryId: 'gas',
          periodId: 'p1',
          amountCents: 9000,
          date: '2026-12-05',
          note: '',
          enteredBy: 'nate@example.com',
        },
      },
    });
  });

  it('adds each limit’s warning status using our warning levels', () => {
    const { result } = renderHook(() => useLimitSummaries('p1'));
    expect(result.current).toEqual([
      {
        summary: { categoryId: 'gas', categoryName: 'Gas', limitCents: 10000, usedCents: 9000 },
        status: 'caution',
      },
    ]);
  });
});

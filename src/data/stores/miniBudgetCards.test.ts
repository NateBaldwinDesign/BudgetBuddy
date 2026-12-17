import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AllowanceSchema, MiniBudgetFundingSchema, PurchaseSchema } from '../schemas';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useMiniBudgetSavingsLinksStore,
  useMiniBudgetReleasesStore,
  useSavingsPlansStore,
  useSavingsActivityStore,
} from './entityStores';
import { useMiniBudgetCards } from './miniBudgetCards';

const metadata = {
  updatedAt: '2026-10-01T00:00:00Z',
  updatedBy: 'test@example.com',
  deleted: false,
};
describe('mini-budget paycheck cards', () => {
  beforeEach(() => {
    useMiniBudgetGroupsStore.setState({ byId: {} });
    useMiniBudgetLinesStore.setState({ byId: {} });
    useMiniBudgetFundingStore.setState({ byId: {} });
    usePurchasesStore.setState({ byId: {} });
    useMiniBudgetSavingsLinksStore.setState({ byId: {} });
    useMiniBudgetReleasesStore.setState({ byId: {} });
    useSavingsPlansStore.setState({ byId: {} });
    useSavingsActivityStore.setState({ byId: {} });
    const budget = AllowanceSchema.parse({
      ...metadata,
      id: 'budget',
      name: 'Holiday',
      kind: 'miniBudget',
      frequency: 'paycheck',
      otherMoneyCents: 0,
      spendingTargetCents: 24000,
    });
    useAllowancesStore.setState({ byId: { budget } });
    usePayPeriodsStore.setState({
      byId: {
        a: { ...metadata, id: 'a', startDate: '2026-10-01', endDate: '2026-10-14' },
        b: { ...metadata, id: 'b', startDate: '2026-10-15', endDate: '2026-10-28' },
      },
    } as never);
    const purchase = PurchaseSchema.parse({
      ...metadata,
      id: 'purchase',
      allowanceId: 'budget',
      periodId: 'a',
      date: '2026-10-05',
      amountCents: 7000,
    });
    usePurchasesStore.setState({ byId: { purchase } });
  });
  it('does not let a later reservation change an older paycheck snapshot', () => {
    const { result } = renderHook(() => useMiniBudgetCards('a'));
    expect(result.current[0]).toMatchObject({
      reserveCents: 0,
      directCents: 7000,
      summary: { totalCents: 24000, spentCents: 7000 },
    });
    const funding = MiniBudgetFundingSchema.parse({
      ...metadata,
      id: 'future',
      allowanceId: 'budget',
      source: 'paycheck',
      periodId: 'b',
      amountCents: 18000,
    });
    act(() => useMiniBudgetFundingStore.setState({ byId: { future: funding } }));
    const later = renderHook(() => useMiniBudgetCards('a'));
    expect(later.result.current[0]).toMatchObject({
      reserveCents: 0,
      directCents: 7000,
      periodMoneyInCents: 0,
      summary: { totalCents: 24000, moneyInCents: 0 },
    });
  });

  it('keeps future recorded purchases out of the older snapshot', () => {
    const future = PurchaseSchema.parse({
      ...metadata,
      id: 'futurePurchase',
      allowanceId: 'budget',
      periodId: 'b',
      date: '2026-10-20',
      amountCents: 10000,
    });
    usePurchasesStore.setState({ byId: { ...usePurchasesStore.getState().byId, future } });
    const { result } = renderHook(() => useMiniBudgetCards('a'));
    expect(result.current[0]?.summary.spentCents).toBe(7000);
    expect(result.current[0]?.directCents).toBe(7000);
  });
});

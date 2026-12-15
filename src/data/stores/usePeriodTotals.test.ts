import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useBillsStore,
  useIncomeEntriesStore,
  useMiniBudgetFundingStore,
  usePurchasesStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSpendingLimitsStore,
} from './entityStores';
import { getPeriodTotals, usePeriodTotals } from './usePeriodTotals';
import { goalPaymentId } from '../../functions/planGoalSavings';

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
    usePurchasesStore.setState({ byId: {} });
    useMiniBudgetFundingStore.setState({ byId: {} });
    useSavingsGoalsStore.setState({ byId: {} });
    useSavingsActivityStore.setState({ byId: {} });
    useSpendingLimitsStore.setState({
      byId: {
        food: { ...meta, id: 'food', allowanceId: 'food', amountCents: 40000, periodId: null },
      },
    });
  });

  it('totals one pay period from the saved data, counting planned expenses as bills', () => {
    const { result } = renderHook(() => usePeriodTotals('p1'));
    expect(result.current).toMatchObject({
      incomeInCents: 100000,
      incomeNotReceivedCents: 100000,
      billsCents: 12500,
      allowancesCents: 40000,
      leftInPaycheckCents: 47500,
    });
  });

  it('takes non-budget purchases in this pay period out of what is left', () => {
    const purchase = (id: string, allowanceId: string | null, periodId = 'p1') => ({
      ...meta,
      id,
      date: '2026-12-05',
      amountCents: 1200,
      allowanceId,
      periodId,
      note: '',
      enteredBy: 'nate@example.com',
      miniBudgetLineId: null,
      merchant: '',
      splitId: null,
    });
    usePurchasesStore.setState({
      byId: {
        a: purchase('a', null),
        b: purchase('b', 'food'),
        c: purchase('c', null, 'p2'),
      },
    });
    const { result } = renderHook(() => usePeriodTotals('p1'));
    expect(result.current.nonBudgetSpendingCents).toBe(1200);
    expect(result.current.leftInPaycheckCents).toBe(46300);
  });

  describe('mini budget purchases (decision 0051)', () => {
    beforeEach(() => {
      useAllowancesStore.setState({
        byId: {
          xmas: {
            ...meta,
            id: 'xmas',
            name: 'Christmas',
            archived: false,
            categoryId: null,
            flexible: false,
            frequency: 'paycheck',
            monthPaycheck: 'split',
            kind: 'miniBudget',
            startDate: null,
            endDate: null,
            otherMoneyCents: 0,
            splitMode: 'dollars',
          },
        },
      });
      usePurchasesStore.setState({
        byId: {
          a: {
            ...meta,
            id: 'a',
            date: '2026-12-05',
            amountCents: 1200,
            allowanceId: 'xmas',
            periodId: 'p1',
            note: '',
            enteredBy: 'nate@example.com',
            miniBudgetLineId: null,
            merchant: '',
            splitId: null,
          },
        },
      });
      return () => useAllowancesStore.setState({ byId: {} });
    });

    it('leaves them out when money set aside covers them', () => {
      useMiniBudgetFundingStore.setState({
        byId: {
          f: {
            ...meta,
            id: 'f',
            allowanceId: 'xmas',
            source: 'savings',
            transferStatus: 'untracked',
            transferredCents: 0,
            periodId: null,
            goalId: 'trip',
            amountCents: 1200,
          },
        },
      });
      const { result } = renderHook(() => usePeriodTotals('p1'));
      expect(result.current.overagesCents).toBe(0);
      expect(result.current.leftInPaycheckCents).toBe(47500);
    });

    it('takes spending past the money added out of this paycheck', () => {
      const { result } = renderHook(() => usePeriodTotals('p1'));
      expect(result.current.overagesCents).toBe(1200);
      expect(result.current.leftInPaycheckCents).toBe(46300);
    });

    it('gives the sheet tab the same numbers as the app', () => {
      const { result } = renderHook(() => usePeriodTotals('p1'));
      expect(getPeriodTotals('p1')).toEqual(result.current);
    });
  });

  it('counts transferred savings once without using an allowance or counting as spending', () => {
    useSavingsGoalsStore.setState({
      byId: {
        trip: {
          ...meta,
          id: 'trip',
          name: 'Trip',
          balanceCents: 3500,
          targetCents: null,
          targetDate: null,
          regularAmountCents: 2000,
          frequency: 'paycheck',
          monthPaycheck: 'split',
        },
      },
    });
    const id = goalPaymentId('trip', 'p1');
    useSavingsActivityStore.setState({
      byId: {
        [id]: {
          ...meta,
          id,
          goalId: 'trip',
          periodId: 'p1',
          amountCents: 3500,
          date: '2026-12-10',
          note: 'Extra savings',
        },
      },
    });
    const { result } = renderHook(() => usePeriodTotals('p1'));
    expect(result.current).toMatchObject({
      savingsCents: 3500,
      allowancesCents: 40000,
      nonBudgetSpendingCents: 0,
      overagesCents: 0,
      leftInPaycheckCents: 44000,
    });
  });

  it('takes money planned for savings goals out of what is left', () => {
    useSavingsGoalsStore.setState({
      byId: {
        trip: {
          ...meta,
          id: 'trip',
          name: 'Trip',
          balanceCents: 0,
          targetCents: null,
          targetDate: null,
          regularAmountCents: 10000,
          frequency: 'paycheck',
          monthPaycheck: 'split',
        },
      },
    });
    const { result } = renderHook(() => usePeriodTotals('p1'));
    expect(result.current.savingsCents).toBe(10000);
    expect(result.current.leftInPaycheckCents).toBe(37500);
  });
});

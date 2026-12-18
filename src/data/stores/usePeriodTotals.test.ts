import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { calculateLeftover } from './carryoverActions';
import { goalPaymentId } from '../../functions/planGoalSavings';
import {
  AllowanceSchema,
  IncomeEntrySchema,
  MiniBudgetFundingSchema,
  PayPeriodSchema,
  PurchaseSchema,
  SpendingLimitSchema,
} from '../schemas';
import {
  useMiniBudgetReleasesStore,
  useMiniBudgetSavingsLinksStore,
  usePayPeriodsStore,
  useSavingsPlansStore,
  useSettingsStore,
} from './entityStores';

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

afterEach(() => vi.useRealTimers());

describe('mini budget and allowance accounting regressions', () => {
  beforeEach(() => {
    useBillOccurrencesStore.setState({ byId: {} });
    useBillsStore.setState({ byId: {} });
    useSavingsGoalsStore.setState({ byId: {} });
    useSavingsActivityStore.setState({ byId: {} });
    useSavingsPlansStore.setState({ byId: {} });
    useSpendingLimitsStore.setState({ byId: {} });
    useMiniBudgetFundingStore.setState({ byId: {} });
    useMiniBudgetSavingsLinksStore.setState({ byId: {} });
    useMiniBudgetReleasesStore.setState({ byId: {} });
    usePayPeriodsStore.setState({
      byId: {
        before: PayPeriodSchema.parse({
          ...meta,
          id: 'before',
          startDate: '2026-11-20',
          endDate: '2026-12-03',
          leftoverChoice: 'left',
        }),
        first: PayPeriodSchema.parse({
          ...meta,
          id: 'first',
          startDate: '2026-12-04',
          endDate: '2026-12-17',
          leftoverChoice: 'left',
        }),
        next: PayPeriodSchema.parse({
          ...meta,
          id: 'next',
          startDate: '2026-12-18',
          endDate: '2026-12-31',
        }),
      },
    });
    useSettingsStore.setState({
      byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
    });
    useIncomeEntriesStore.setState({
      byId: {
        pay: IncomeEntrySchema.parse({
          ...meta,
          id: 'pay',
          date: '2026-12-04',
          periodId: 'first',
          source: 'paycheck',
          name: 'Pay',
          expectedCents: 100000,
          isReceived: true,
        }),
      },
    });
    useAllowancesStore.setState({
      byId: {
        holiday: AllowanceSchema.parse({
          ...meta,
          id: 'holiday',
          name: 'Holiday',
          kind: 'miniBudget',
        }),
      },
    });
    usePurchasesStore.setState({
      byId: {
        buy: PurchaseSchema.parse({
          ...meta,
          id: 'buy',
          date: '2026-12-05',
          periodId: 'first',
          amountCents: 37000,
          allowanceId: 'holiday',
          enteredBy: '',
        }),
      },
    });
  });

  it('keeps a finished paycheck at the number it showed on its last day, and the prompt agrees', () => {
    useAllowancesStore.setState({
      byId: {
        gifts: AllowanceSchema.parse({
          ...meta,
          id: 'gifts',
          name: 'Gifts',
          archived: true,
          archivedOn: '2026-12-14',
        }),
        food: AllowanceSchema.parse({ ...meta, id: 'food', name: 'Food' }),
      },
    });
    useSpendingLimitsStore.setState({
      byId: {
        giftsLimit: SpendingLimitSchema.parse({
          ...meta,
          id: 'giftsLimit',
          allowanceId: 'gifts',
          periodId: null,
          amountCents: 50000,
        }),
        foodLimit: SpendingLimitSchema.parse({
          ...meta,
          id: 'foodLimit',
          allowanceId: 'food',
          periodId: null,
          amountCents: 20000,
        }),
      },
    });
    usePurchasesStore.setState({
      byId: {
        food: PurchaseSchema.parse({
          ...meta,
          id: 'food',
          date: '2026-12-05',
          periodId: 'first',
          amountCents: 5000,
          allowanceId: 'food',
          enteredBy: '',
        }),
      },
    });
    const lastDay = getPeriodTotals('first', '2026-12-17').leftInPaycheckCents;
    expect(getPeriodTotals('first', '2026-12-18').leftInPaycheckCents).toBe(lastDay);
    expect(calculateLeftover('first', '2026-12-18')).toBe(lastDay);
  });

  it('does not increase the earlier paycheck when the next paycheck allocates reserve', () => {
    const before = getPeriodTotals('first', '2026-12-10').leftInPaycheckCents;
    useMiniBudgetFundingStore.setState({
      byId: {
        later: MiniBudgetFundingSchema.parse({
          ...meta,
          id: 'later',
          allowanceId: 'holiday',
          source: 'paycheck',
          periodId: 'next',
          amountCents: 116000,
        }),
      },
    });
    expect(getPeriodTotals('first', '2026-12-10')).toMatchObject({
      miniBudgetSpendingCents: 37000,
      leftInPaycheckCents: before,
    });
  });

  it('classifies a fully spent same-paycheck allocation as purchases, not unused reserve', () => {
    useMiniBudgetFundingStore.setState({
      byId: {
        reserve: MiniBudgetFundingSchema.parse({
          ...meta,
          id: 'reserve',
          allowanceId: 'holiday',
          source: 'paycheck',
          periodId: 'first',
          amountCents: 37000,
        }),
      },
    });
    expect(getPeriodTotals('first', '2026-12-10')).toMatchObject({
      setAsideCents: 0,
      miniBudgetSpendingCents: 37000,
      overagesCents: 0,
      leftInPaycheckCents: 63000,
    });
  });

  it('counts actual spending once when its allowance funding predates tracking, without inventing a full allowance', () => {
    useAllowancesStore.setState({
      byId: {
        everyday: AllowanceSchema.parse({
          ...meta,
          id: 'everyday',
          name: 'Everyday',
          frequency: 'month',
          monthPaycheck: 'second',
        }),
      },
    });
    useSpendingLimitsStore.setState({
      byId: {
        limit: SpendingLimitSchema.parse({
          ...meta,
          id: 'limit',
          allowanceId: 'everyday',
          periodId: null,
          amountCents: 10000,
        }),
      },
    });
    usePurchasesStore.setState({
      byId: {
        buy: PurchaseSchema.parse({
          ...meta,
          id: 'buy',
          date: '2026-12-05',
          periodId: 'first',
          amountCents: 5000,
          allowanceId: 'everyday',
          enteredBy: '',
        }),
      },
    });
    useIncomeEntriesStore.setState({
      byId: {
        pay: IncomeEntrySchema.parse({
          ...meta,
          id: 'pay',
          date: '2026-12-04',
          periodId: 'first',
          source: 'paycheck',
          name: 'Pay',
          expectedCents: 25000,
          isReceived: true,
        }),
      },
    });
    useBillOccurrencesStore.setState({
      byId: { bill: occurrence('bill', 'bill', 12437, 'first') },
    });
    expect(getPeriodTotals('first', '2026-12-10')).toMatchObject({
      allowancesCents: 0,
      overagesCents: 5000,
      leftInPaycheckCents: 7563,
    });
  });

  it('requires a shared tracking choice instead of guessing that imported monthly plans were funded', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    useSettingsStore.setState({ byId: {} });
    usePayPeriodsStore.setState((state) => ({
      byId: {
        ...state.byId,
        first: PayPeriodSchema.parse({
          ...meta,
          id: 'first',
          startDate: '2026-12-04',
          endDate: '2026-12-17',
        }),
      },
    }));
    useAllowancesStore.setState({
      byId: {
        everyday: AllowanceSchema.parse({
          ...meta,
          id: 'everyday',
          name: 'Everyday',
          frequency: 'month',
          monthPaycheck: 'second',
        }),
      },
    });
    useSpendingLimitsStore.setState({
      byId: {
        global: SpendingLimitSchema.parse({
          ...meta,
          id: 'global',
          allowanceId: 'everyday',
          amountCents: 10000,
        }),
        previous: SpendingLimitSchema.parse({
          ...meta,
          id: 'previous',
          allowanceId: 'everyday',
          periodId: 'before',
          amountCents: 8000,
        }),
      },
    });
    usePurchasesStore.setState({
      byId: {
        buy: PurchaseSchema.parse({
          ...meta,
          id: 'buy',
          date: '2026-12-05',
          periodId: 'first',
          amountCents: 5000,
          allowanceId: 'everyday',
          enteredBy: '',
        }),
      },
    });
    const { result } = renderHook(() => usePeriodTotals('first'));
    const next = renderHook(() => usePeriodTotals('next'));
    expect(next.result.current.carryoverCents).toBe(100000);
    expect((result.current.accountingIssues ?? []).join(' ')).toMatch(/tracking|monthly reserve/i);
    expect((getPeriodTotals('next', '2026-12-10').accountingIssues ?? []).join(' ')).toMatch(
      /tracking|monthly reserve/i,
    );
    act(() => {
      useSettingsStore.setState({
        byId: {
          budgetStartDate: { ...meta, id: 'budgetStartDate', value: '2026-12-04' },
        },
      });
    });
    expect(result.current).toMatchObject({
      allowancesCents: 0,
      overagesCents: 5000,
      leftInPaycheckCents: 95000,
    });
    expect(result.current.accountingIssues ?? []).toEqual([]);
    expect(getPeriodTotals('next', '2026-12-10').accountingIssues ?? []).toEqual([]);
    expect(next.result.current.carryoverCents).toBe(95000);
  });
});

describe('usePeriodTotals', () => {
  beforeEach(() => {
    usePayPeriodsStore.setState({
      byId: {
        p1: PayPeriodSchema.parse({
          ...meta,
          id: 'p1',
          startDate: '2026-12-04',
          endDate: '2026-12-17',
        }),
        p2: PayPeriodSchema.parse({
          ...meta,
          id: 'p2',
          startDate: '2026-12-18',
          endDate: '2026-12-31',
        }),
      },
    });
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
            availableDate: '2026-12-04',
          },
        },
      });
      const { result } = renderHook(() => usePeriodTotals('p1'));
      expect(result.current.overagesCents).toBe(0);
      expect(result.current.leftInPaycheckCents).toBe(47500);
    });

    it('takes spending past the money added out of this paycheck', () => {
      const { result } = renderHook(() => usePeriodTotals('p1'));
      expect(result.current.overagesCents).toBe(0);
      expect(result.current.miniBudgetSpendingCents).toBe(1200);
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
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 10));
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

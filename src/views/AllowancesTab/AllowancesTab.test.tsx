import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import type { PayPeriod, Purchase, SpendingLimit } from '../../data/schemas';
import {
  useAllowancesStore,
  useIncomeEntriesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { AllowancesTab } from './AllowancesTab';

const actions = vi.hoisted(() => ({
  savePurchase: vi.fn(),
  removePurchase: vi.fn(),
  saveSpendingLimit: vi.fn(),
  applyAllowanceTrims: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../data/stores/spendingActions', () => actions);

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const period: PayPeriod = {
  ...meta,
  id: 'pay-2026-12-18',
  startDate: '2026-12-18',
  endDate: '2026-12-31',
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open',
};
const purchase = (id: string, amountCents: number, note: string): Purchase => ({
  ...meta,
  id,
  date: '2026-12-19',
  amountCents,
  allowanceId: 'food',
  periodId: period.id,
  note,
  enteredBy: 'nate@example.com',
  miniBudgetLineId: null,
  merchant: '',
  splitId: null,
});
const groceriesLimit: SpendingLimit = {
  ...meta,
  id: 'limit_food_all',
  allowanceId: 'food',
  periodId: null,
  amountCents: 40000,
};

const renderTab = () => {
  const location = memoryLocation({ path: '/paycheck/allowances', record: true });
  render(
    <Router hook={location.hook}>
      <AllowancesTab periodId={period.id} periodLabel="Dec 18" today="2026-12-20" />
    </Router>,
  );
  return location;
};

describe('AllowancesTab', () => {
  beforeEach(() => {
    usePayPeriodsStore.setState({ byId: { [period.id]: period } });
    useAllowancesStore.setState({
      byId: {
        food: {
          ...meta,
          id: 'food',
          name: 'Groceries',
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
    useSpendingLimitsStore.setState({ byId: {} });
    usePurchasesStore.setState({ byId: {} });
    useIncomeEntriesStore.setState({ byId: {} });
    useMiniBudgetFundingStore.setState({ byId: {} });
    useMiniBudgetGroupsStore.setState({ byId: {} });
    useMiniBudgetLinesStore.setState({ byId: {} });
  });

  it('explains what to do when there are no allowances', async () => {
    const location = renderTab();
    expect(screen.getByText('No allowances yet')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Set up allowances' }));
    expect(location.history.at(-1)).toBe('/allowances');
  });

  it('shows each allowance with how much is used', () => {
    useSpendingLimitsStore.setState({ byId: { [groceriesLimit.id]: groceriesLimit } });
    usePurchasesStore.setState({
      byId: { a: purchase('a', 30000, 'Costco'), b: purchase('b', 1000, '') },
    });
    renderTab();
    const limits = screen.getByRole('region', { name: 'Everyday spending' });
    expect(within(limits).getByText('78% · $310.00 of $400.00')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Purchases' })).not.toBeInTheDocument();
  });

  describe('a skipped allowance', () => {
    const skipped: SpendingLimit = {
      ...groceriesLimit,
      id: 'limit_food_period',
      periodId: period.id,
      amountCents: 0,
    };

    it('hides its card and lists it as skipped, ready to bring back', async () => {
      useSpendingLimitsStore.setState({
        byId: { [groceriesLimit.id]: groceriesLimit, [skipped.id]: skipped },
      });
      renderTab();
      expect(
        screen.queryByRole('button', { name: 'Change Groceries for this paycheck' }),
      ).not.toBeInTheDocument();
      const list = screen.getByRole('region', { name: 'Skipped this paycheck' });
      await userEvent.click(within(list).getByRole('button', { name: 'Groceries' }));
      const sheet = screen.getByRole('dialog', { name: 'Groceries' });
      expect(within(sheet).getByRole('button', { name: 'Use usual amount' })).toBeInTheDocument();
    });

    it('still shows its card, over budget, when something was spent on it', () => {
      useSpendingLimitsStore.setState({
        byId: { [groceriesLimit.id]: groceriesLimit, [skipped.id]: skipped },
      });
      usePurchasesStore.setState({ byId: { a: purchase('a', 1500, 'Milk') } });
      renderTab();
      expect(
        screen.getByRole('button', { name: 'Change Groceries for this paycheck' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('region', { name: 'Skipped this paycheck' }),
      ).not.toBeInTheDocument();
    });
  });

  describe('mini budgets', () => {
    const christmas = (startDate: string, endDate: string) => ({
      ...meta,
      id: 'xmas',
      name: 'Christmas',
      categoryId: null,
      flexible: false,
      frequency: 'paycheck' as const,
      monthPaycheck: 'split' as const,
      kind: 'miniBudget' as const,
      startDate,
      endDate,
      otherMoneyCents: 100000,
      otherMoneyAvailableDate: '2026-12-18',
      spendingTargetCents: 100000,
      splitMode: 'dollars' as const,
      archived: false,
    });

    it('shows a card for a mini budget open during this paycheck, and opens it', async () => {
      useAllowancesStore.setState({ byId: { xmas: christmas('2026-12-01', '2026-12-24') } });
      useMiniBudgetGroupsStore.setState({
        byId: { g: { ...meta, id: 'g', allowanceId: 'xmas', name: 'Kids', sortOrder: 0 } },
      });
      useMiniBudgetLinesStore.setState({
        byId: {
          l1: {
            ...meta,
            id: 'l1',
            allowanceId: 'xmas',
            groupId: 'g',
            name: 'Ava',
            plannedCents: 90000,
            sortOrder: 0,
          },
        },
      });
      usePurchasesStore.setState({
        byId: { a: { ...purchase('a', 42000, 'Toys'), allowanceId: 'xmas' } },
      });
      const location = renderTab();
      const section = screen.getByRole('region', { name: 'Mini budgets' });
      expect(within(section).getByText('42% · $420.00 of $1,000.00')).toBeInTheDocument();
      expect(
        within(section).getByText(
          /Mini budget · \$900.00 planned · \$580.00 reserved at paycheck end/,
        ),
      ).toBeInTheDocument();
      await userEvent.click(within(section).getByRole('button', { name: 'Open Christmas' }));
      expect(location.history.at(-1)).toBe('/allowances/xmas');
    });

    it('leaves out mini budgets whose window misses this paycheck', () => {
      useAllowancesStore.setState({ byId: { xmas: christmas('2027-01-01', '2027-01-10') } });
      renderTab();
      expect(screen.queryByRole('region', { name: 'Mini budgets' })).not.toBeInTheDocument();
    });

    it('shows an unresolved source instead of offering trims from an incomplete balance', () => {
      useAllowancesStore.setState({
        byId: { xmas: { ...christmas('2026-12-01', '2026-12-24'), otherMoneyAvailableDate: null } },
      });
      renderTab();
      expect(screen.getByRole('button', { name: 'Review mini budgets' })).toBeInTheDocument();
      expect(
        screen.getByText('Needs your choice — review source availability'),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Trim flexible allowances' }),
      ).not.toBeInTheDocument();
    });
  });

  it('opens an allowance to change its amount for this paycheck only', async () => {
    useSpendingLimitsStore.setState({ byId: { [groceriesLimit.id]: groceriesLimit } });
    renderTab();
    await userEvent.click(
      screen.getByRole('button', { name: 'Change Groceries for this paycheck' }),
    );
    const sheet = screen.getByRole('dialog', { name: 'Groceries' });
    expect(within(sheet).getByText(/Only changes the Dec 18 paycheck/)).toBeInTheDocument();
  });

  describe('when the paycheck is short', () => {
    const paycheck = (expectedCents: number) => ({
      ...meta,
      id: 'pay',
      sourceId: null,
      source: 'paycheck' as const,
      name: 'Paycheck',
      date: period.startDate,
      periodId: period.id,
      expectedCents,
      actualCents: null,
      isReceived: false,
      notes: '',
    });
    const funLimit: SpendingLimit = {
      ...meta,
      id: 'limit_fun_all',
      allowanceId: 'fun',
      periodId: null,
      amountCents: 20000,
    };

    beforeEach(() => {
      useAllowancesStore.setState({
        byId: {
          food: {
            ...meta,
            id: 'food',
            name: 'Groceries',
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
          fun: {
            ...meta,
            id: 'fun',
            name: 'Fun',
            categoryId: null,
            flexible: true,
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
        byId: { [groceriesLimit.id]: groceriesLimit, [funLimit.id]: funLimit },
      });
    });

    it('suggests trimming flexible allowances, and applies it only when asked', async () => {
      useIncomeEntriesStore.setState({ byId: { pay: paycheck(50000) } });
      renderTab();
      const card = screen.getByRole('region', { name: 'This paycheck is $100.00 short' });
      expect(within(card).getByText('Fun: $200.00 → $100.00')).toBeInTheDocument();
      expect(actions.applyAllowanceTrims).not.toHaveBeenCalled();
      await userEvent.click(within(card).getByRole('button', { name: 'Trim flexible allowances' }));
      expect(actions.applyAllowanceTrims).toHaveBeenCalledWith(
        period.id,
        new Map([['fun', 10000]]),
      );
    });

    it('says how much is still short when flexible allowances can’t cover it', () => {
      useIncomeEntriesStore.setState({ byId: { pay: paycheck(30000) } });
      renderTab();
      const card = screen.getByRole('region', { name: 'This paycheck is $300.00 short' });
      expect(within(card).getByText(/Still \$100\.00 short/)).toBeInTheDocument();
    });

    it('points to the Allowances page when nothing is flexible', async () => {
      useAllowancesStore.setState({
        byId: {
          food: {
            ...meta,
            id: 'food',
            name: 'Groceries',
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
      useSpendingLimitsStore.setState({ byId: { [groceriesLimit.id]: groceriesLimit } });
      useIncomeEntriesStore.setState({ byId: { pay: paycheck(30000) } });
      const location = renderTab();
      const card = screen.getByRole('region', { name: 'This paycheck is $100.00 short' });
      await userEvent.click(
        within(card).getByRole('button', { name: 'Choose flexible allowances' }),
      );
      expect(location.history.at(-1)).toBe('/allowances');
    });

    it('stays quiet when the paycheck covers everything', () => {
      useIncomeEntriesStore.setState({ byId: { pay: paycheck(100000) } });
      renderTab();
      expect(screen.queryByRole('region', { name: /short/ })).not.toBeInTheDocument();
    });
  });
});

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import type { PayPeriod, Purchase } from '../../data/schemas';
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
import { PurchasesTab } from './PurchasesTab';

vi.mock('../../data/stores/spendingActions', () => ({
  savePurchase: vi.fn(),
  removePurchase: vi.fn(),
  saveSpendingLimit: vi.fn(),
  applyAllowanceTrims: vi.fn(() => Promise.resolve()),
}));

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
const renderTab = () => {
  const location = memoryLocation({ path: '/paycheck/purchases', record: true });
  render(
    <Router hook={location.hook}>
      <PurchasesTab periodId={period.id} today="2026-12-20" />
    </Router>,
  );
};

describe('PurchasesTab', () => {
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

  it('explains what to do when there are no purchases', () => {
    renderTab();
    expect(screen.getByText('No purchases in this pay period')).toBeInTheDocument();
  });

  it('lists the purchases with their total', () => {
    usePurchasesStore.setState({
      byId: { a: purchase('a', 30000, 'Costco'), b: purchase('b', 1000, '') },
    });
    renderTab();
    const list = screen.getByRole('region', { name: 'Purchases' });
    expect(within(list).getByText('$310.00')).toBeInTheDocument();
    expect(within(list).getByText('Costco')).toBeInTheDocument();
    // A purchase with no note shows its allowance instead.
    expect(within(list).getByText('Groceries')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Everyday spending' })).not.toBeInTheDocument();
  });

  it('shows where a purchase was, with its note when it says something else', () => {
    usePurchasesStore.setState({
      byId: {
        a: { ...purchase('a', 3000, 'Fill up'), merchant: 'Maverik' },
        b: { ...purchase('b', 2000, 'costco'), merchant: 'Costco' },
      },
    });
    renderTab();
    const list = screen.getByRole('region', { name: 'Purchases' });
    expect(within(list).getByText('Maverik')).toBeInTheDocument();
    expect(within(list).getByText('Dec 19 · Groceries · Fill up')).toBeInTheDocument();
    expect(within(list).getByText('Costco')).toBeInTheDocument();
    expect(within(list).getAllByText('Dec 19 · Groceries')).toHaveLength(1);
  });

  it('shows a split purchase once, with its total', () => {
    usePurchasesStore.setState({
      byId: {
        a: { ...purchase('a', 6000, ''), merchant: 'Target', splitId: 's1' },
        b: { ...purchase('b', 4000, ''), merchant: 'Target', splitId: 's1', allowanceId: null },
      },
    });
    renderTab();
    const list = screen.getByRole('region', { name: 'Purchases' });
    expect(within(list).getAllByText('Target')).toHaveLength(1);
    expect(within(list).getByText('Dec 19 · Split 2 ways')).toBeInTheDocument();
    expect(within(list).getAllByText('$100.00')).toHaveLength(2);
  });

  it('labels purchases with no allowance as non-budget spending', () => {
    usePurchasesStore.setState({
      byId: { a: { ...purchase('a', 2500, 'Parking'), allowanceId: null } },
    });
    renderTab();
    const list = screen.getByRole('region', { name: 'Purchases' });
    expect(within(list).getByText('Parking')).toBeInTheDocument();
    expect(within(list).getByText(/Non-budget spending/)).toBeInTheDocument();
  });

  it('finds purchases by search and allowance, totaling what is shown', async () => {
    usePurchasesStore.setState({
      byId: {
        a: { ...purchase('a', 3000, ''), merchant: 'Costco' },
        b: { ...purchase('b', 2000, ''), merchant: 'Maverik' },
        c: { ...purchase('c', 500, 'Parking'), allowanceId: null },
      },
    });
    renderTab();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search purchases' }), 'costco');
    const list = screen.getByRole('region', { name: 'Purchases' });
    expect(within(list).getByText('Showing 1 of 3')).toBeInTheDocument();
    expect(within(list).queryByText('Maverik')).not.toBeInTheDocument();
    expect(within(list).getAllByText('$30.00')).toHaveLength(2);
    await userEvent.click(within(list).getByRole('button', { name: 'Clear filters' }));
    await userEvent.click(within(list).getByRole('button', { name: /Allowance/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Non-budget spending' }));
    expect(within(list).getByText('Parking')).toBeInTheDocument();
    expect(within(list).queryByText('Costco')).not.toBeInTheDocument();
  });

  it('opens a purchase to edit it', async () => {
    usePurchasesStore.setState({ byId: { a: purchase('a', 3000, 'Costco') } });
    renderTab();
    await userEvent.click(screen.getByRole('button', { name: /Costco/ }));
    expect(screen.getByRole('dialog', { name: 'Edit purchase' })).toBeInTheDocument();
  });
});

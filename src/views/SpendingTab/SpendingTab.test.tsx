import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import type { PayPeriod, Purchase, SpendingLimit } from '../../data/schemas';
import {
  useCategoriesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { SpendingTab } from './SpendingTab';

const actions = vi.hoisted(() => ({
  savePurchase: vi.fn(),
  removePurchase: vi.fn(),
  saveSpendingLimit: vi.fn(),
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
  status: 'open',
};
const purchase = (id: string, amountCents: number, note: string): Purchase => ({
  ...meta,
  id,
  date: '2026-12-19',
  amountCents,
  categoryId: 'food',
  periodId: period.id,
  note,
  enteredBy: 'nate@example.com',
});
const groceriesLimit: SpendingLimit = {
  ...meta,
  id: 'limit_food_all',
  categoryId: 'food',
  periodId: null,
  amountCents: 40000,
};

const renderTab = () => {
  const location = memoryLocation({ path: '/paycheck/spending', record: true });
  render(
    <Router hook={location.hook}>
      <SpendingTab periodId={period.id} periodLabel="Dec 18" today="2026-12-20" />
    </Router>,
  );
  return location;
};

describe('SpendingTab', () => {
  beforeEach(() => {
    usePayPeriodsStore.setState({ byId: { [period.id]: period } });
    useCategoriesStore.setState({
      byId: { food: { ...meta, id: 'food', name: 'Groceries', archived: false } },
    });
    useSpendingLimitsStore.setState({ byId: {} });
    usePurchasesStore.setState({ byId: {} });
  });

  it('explains what to do when there are no allowances or purchases', async () => {
    const location = renderTab();
    expect(screen.getByText('No allowances yet')).toBeInTheDocument();
    expect(screen.getByText('No purchases in this pay period')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Set up allowances' }));
    expect(location.history.at(-1)).toBe('/allowances');
  });

  it('shows each allowance with how much is used, and the purchases', () => {
    useSpendingLimitsStore.setState({ byId: { [groceriesLimit.id]: groceriesLimit } });
    usePurchasesStore.setState({
      byId: { a: purchase('a', 30000, 'Costco'), b: purchase('b', 1000, '') },
    });
    renderTab();
    const limits = screen.getByRole('region', { name: 'Everyday spending' });
    expect(within(limits).getByText('$310.00 of $400.00')).toBeInTheDocument();
    const list = screen.getByRole('region', { name: 'Purchases' });
    expect(within(list).getByText('$310.00')).toBeInTheDocument();
    expect(within(list).getByText('Costco')).toBeInTheDocument();
    // A purchase with no note shows its category instead.
    expect(within(list).getByText('Groceries')).toBeInTheDocument();
  });

  it('opens a purchase to edit it', async () => {
    usePurchasesStore.setState({ byId: { a: purchase('a', 3000, 'Costco') } });
    renderTab();
    await userEvent.click(screen.getByRole('button', { name: /Costco/ }));
    expect(screen.getByRole('dialog', { name: 'Edit purchase' })).toBeInTheDocument();
  });

  it('opens a category to change its amount for this paycheck only', async () => {
    useSpendingLimitsStore.setState({ byId: { [groceriesLimit.id]: groceriesLimit } });
    renderTab();
    await userEvent.click(
      screen.getByRole('button', { name: 'Change Groceries for this paycheck' }),
    );
    const sheet = screen.getByRole('dialog', { name: 'Groceries' });
    expect(within(sheet).getByText(/Only changes the Dec 18 paycheck/)).toBeInTheDocument();
  });
});

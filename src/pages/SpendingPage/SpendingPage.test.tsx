import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PayPeriod, Purchase, SpendingLimit } from '../../data/schemas';
import {
  useCategoriesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { SpendingPage } from './SpendingPage';

const actions = vi.hoisted(() => ({
  savePurchase: vi.fn(),
  removePurchase: vi.fn(),
  saveSpendingLimit: vi.fn(),
}));
vi.mock('../../data/stores/spendingActions', () => actions);
vi.mock('../../functions/plainDate', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  todayPlainDate: () => '2026-12-20',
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

describe('SpendingPage', () => {
  beforeEach(() => {
    usePayPeriodsStore.setState({ byId: { [period.id]: period } });
    useCategoriesStore.setState({
      byId: { food: { ...meta, id: 'food', name: 'Groceries', archived: false } },
    });
    useSpendingLimitsStore.setState({ byId: {} });
    usePurchasesStore.setState({ byId: {} });
  });

  it('explains what to do when there are no limits or purchases', () => {
    render(<SpendingPage />);
    expect(screen.getByRole('heading', { name: 'Spending', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('No everyday spending yet')).toBeInTheDocument();
    expect(screen.getByText('No purchases in this pay period')).toBeInTheDocument();
  });

  it('shows each limit with how much is used, and the purchases', () => {
    useSpendingLimitsStore.setState({ byId: { [groceriesLimit.id]: groceriesLimit } });
    usePurchasesStore.setState({
      byId: { a: purchase('a', 30000, 'Costco'), b: purchase('b', 1000, '') },
    });
    render(<SpendingPage />);
    const limits = screen.getByRole('region', { name: 'Everyday spending' });
    expect(within(limits).getByText('$310.00 of $400.00')).toBeInTheDocument();
    expect(within(limits).getByText(/Heads up/)).toBeInTheDocument();
    const list = screen.getByRole('region', { name: 'Purchases' });
    expect(within(list).getByText('$310.00')).toBeInTheDocument();
    expect(within(list).getByText('Costco')).toBeInTheDocument();
    // A purchase with no note shows its category instead.
    expect(within(list).getByText('Groceries')).toBeInTheDocument();
  });

  it('opens a purchase to edit it, and opens the limits editor', async () => {
    usePurchasesStore.setState({ byId: { a: purchase('a', 3000, 'Costco') } });
    render(<SpendingPage />);
    await userEvent.click(screen.getByRole('button', { name: /Costco/ }));
    expect(screen.getByRole('dialog', { name: 'Edit purchase' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit limits' }));
    expect(screen.getByRole('dialog', { name: 'Everyday spending' })).toBeInTheDocument();
  });

  it('has the floating button to log a purchase', () => {
    render(<SpendingPage />);
    expect(screen.getByRole('button', { name: 'Purchase' })).toBeInTheDocument();
  });
});

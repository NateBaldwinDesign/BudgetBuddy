import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillOccurrence } from '../../data/schemas';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useCategoriesStore,
  useDebtsStore,
  useIncomeEntriesStore,
  useMoneyLocationsStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSettingsStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { HomePage } from './HomePage';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const bill = (id: string, graceDays: number) => ({
  ...meta,
  id,
  name: id,
  type: 'bill' as const,
  categoryId: 'misc',
  amountKind: 'fixed' as const,
  amountCents: 5000,
  autoPay: false,
  graceDays,
  schedule: { kind: 'monthlyOnDay' as const, day: 10 },
  endDate: null,
  notes: '',
  active: true,
});
const occurrence = (id: string, dueDate: string, extra: Partial<BillOccurrence> = {}) => ({
  ...meta,
  id,
  itemId: id,
  itemKind: 'bill' as const,
  name: id,
  categoryId: 'misc',
  dueDate,
  originalDueDate: dueDate,
  periodId: dueDate < '2026-12-18' ? 'p1' : 'p2',
  plannedAmountCents: 5000,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  notes: '',
  ...extra,
});
const period = (id: string, startDate: string, endDate: string) => ({
  ...meta,
  id,
  startDate,
  endDate,
  leftoverChoice: null,
  leftoverAmountCents: null,
  status: 'open' as const,
});

function seedBudget() {
  usePayPeriodsStore.setState({
    byId: {
      p1: period('p1', '2026-12-04', '2026-12-17'),
      p2: period('p2', '2026-12-18', '2026-12-31'),
    },
  });
  useBillsStore.setState({
    byId: { Phone: bill('Phone', 0), Water: bill('Water', 5), Internet: bill('Internet', 0) },
  });
  useBillOccurrencesStore.setState({
    byId: {
      Phone: occurrence('Phone', '2026-12-08'),
      Water: occurrence('Water', '2026-12-11'),
      Internet: occurrence('Internet', '2026-12-20'),
      Trash: occurrence('Trash', '2026-12-14', { isPaid: true }),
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
        expectedCents: 300000,
        actualCents: null,
        isReceived: false,
        notes: '',
      },
    },
  });
  useCategoriesStore.setState({
    byId: { gas: { ...meta, id: 'gas', name: 'Gas', archived: false, flexible: false } },
  });
  useSpendingLimitsStore.setState({
    byId: { l1: { ...meta, id: 'l1', categoryId: 'gas', periodId: null, amountCents: 10000 } },
  });
  useMoneyLocationsStore.setState({
    byId: {
      checking: {
        ...meta,
        id: 'checking',
        nickname: 'Checking',
        balanceCents: 150000,
        periodId: null,
      },
      savings: { ...meta, id: 'savings', nickname: 'Savings', balanceCents: 50025, periodId: null },
    },
  });
}

describe('HomePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 12, 9));
    for (const reset of [
      () => useBillsStore.setState({ byId: {} }),
      () => useDebtsStore.setState({ byId: {} }),
      () => useBillOccurrencesStore.setState({ byId: {} }),
      () => usePayPeriodsStore.setState({ byId: {} }),
      () => useIncomeEntriesStore.setState({ byId: {} }),
      () => useCategoriesStore.setState({ byId: {} }),
      () => useSpendingLimitsStore.setState({ byId: {} }),
      () => usePurchasesStore.setState({ byId: {} }),
      () => useMoneyLocationsStore.setState({ byId: {} }),
      () => useSettingsStore.setState({ byId: {} }),
    ])
      reset();
  });
  afterEach(() => vi.useRealTimers());

  it('shows next steps before any bills are added', () => {
    render(<HomePage />);
    expect(screen.getByRole('heading', { name: 'Getting started' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add your bills and debts/ })).toBeInTheDocument();
  });

  it('offers the floating button to log a purchase', () => {
    render(<HomePage />);
    expect(screen.getByRole('button', { name: 'Purchase' })).toBeInTheDocument();
  });

  it('says why this pay period is in the danger zone', () => {
    seedBudget();
    render(<HomePage />);
    expect(screen.queryByRole('heading', { name: 'Getting started' })).not.toBeInTheDocument();
    const banner = screen.getByRole('region', { name: 'Danger zone' });
    expect(banner).toHaveTextContent('Phone is late');
    expect(banner).toHaveTextContent('Water is past due. Pay by Dec 16 to stay safe');
  });

  it('lists unpaid overdue bills and bills due in the next 14 days', () => {
    seedBudget();
    render(<HomePage />);
    const overdue = screen.getByRole('region', { name: 'Unpaid & overdue' });
    expect(
      within(overdue)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([expect.stringContaining('Phone'), expect.stringContaining('Water')]);
    const upcoming = screen.getByRole('region', { name: 'Due in the next 14 days' });
    expect(within(upcoming).getByText('Internet')).toBeInTheDocument();
    expect(within(upcoming).queryByText('Trash')).not.toBeInTheDocument();
  });

  it('shows money in, spending limits, and where our money is', () => {
    seedBudget();
    render(<HomePage />);
    expect(screen.getByText('$3,000.00')).toBeInTheDocument();
    const limits = screen.getByRole('region', { name: 'Everyday spending' });
    expect(within(limits).getByRole('listitem')).toHaveTextContent('Gas');
    expect(screen.getByText('$2,000.25')).toBeInTheDocument();
  });

  it('says when there is nothing overdue or coming up', () => {
    seedBudget();
    useBillOccurrencesStore.setState({ byId: {} });
    render(<HomePage />);
    expect(screen.getByText('Nothing overdue')).toBeInTheDocument();
    expect(screen.getByText('Nothing due in the next 14 days')).toBeInTheDocument();
  });

  it('asks us to balance when a paycheck coming up soon is uneven', () => {
    seedBudget();
    usePayPeriodsStore.setState((state) => ({
      byId: { ...state.byId, p3: period('p3', '2027-01-01', '2027-01-14') },
    }));
    useBillsStore.setState((state) => ({
      byId: { ...state.byId, Rent: bill('Rent', 0), Car: bill('Car', 0) },
    }));
    useBillOccurrencesStore.setState((state) => ({
      byId: {
        ...state.byId,
        Rent: occurrence('Rent', '2027-01-05', { periodId: 'p3', plannedAmountCents: 100000 }),
        Car: occurrence('Car', '2027-01-06', { periodId: 'p3', plannedAmountCents: 100000 }),
      },
    }));
    render(<HomePage />);
    const banner = screen.getByRole('region', { name: 'Some paychecks are uneven' });
    expect(
      within(banner).getByRole('button', { name: 'Review and balance paychecks now' }),
    ).toBeInTheDocument();
  });

  it('doesn’t ask us to balance when nothing can be evened out', () => {
    seedBudget();
    render(<HomePage />);
    expect(
      screen.queryByRole('region', { name: 'Some paychecks are uneven' }),
    ).not.toBeInTheDocument();
  });
});

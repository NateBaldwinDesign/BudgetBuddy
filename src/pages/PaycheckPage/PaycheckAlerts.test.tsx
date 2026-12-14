import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillOccurrence } from '../../data/schemas';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useBillsStore,
  useDebtsStore,
  useIncomeEntriesStore,
  useMoneyLocationsStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSettingsStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { usePreferencesStore } from '../../data/stores/preferencesStore';
import { PaycheckAlerts } from './PaycheckAlerts';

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
  paymentUrl: '',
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
  plannedPayoff: false,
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
  carryoverCents: null,
  balanceCorrectionCents: null,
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
  useMoneyLocationsStore.setState({
    byId: {
      checking: {
        ...meta,
        id: 'checking',
        nickname: 'Checking',
        balanceCents: 150000,
        periodId: null,
        countsTowardBudget: true,
      },
      savings: {
        ...meta,
        id: 'savings',
        nickname: 'Savings',
        balanceCents: 50025,
        periodId: null,
        countsTowardBudget: true,
      },
    },
  });
}

describe('PaycheckAlerts', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 12, 9));
    for (const reset of [
      () => useBillsStore.setState({ byId: {} }),
      () => useDebtsStore.setState({ byId: {} }),
      () => useBillOccurrencesStore.setState({ byId: {} }),
      () => usePayPeriodsStore.setState({ byId: {} }),
      () => useIncomeEntriesStore.setState({ byId: {} }),
      () => useAllowancesStore.setState({ byId: {} }),
      () => useSpendingLimitsStore.setState({ byId: {} }),
      () => usePurchasesStore.setState({ byId: {} }),
      () => useMoneyLocationsStore.setState({ byId: {} }),
      () => useSettingsStore.setState({ byId: {} }),
      () => usePreferencesStore.setState({ balanceReminderHiddenForPeriodId: null }),
    ])
      reset();
  });
  afterEach(() => vi.useRealTimers());

  it('shows next steps before any bills are added', () => {
    render(<PaycheckAlerts periodId="p1" isCurrent today="2026-12-12" />);
    expect(screen.getByRole('heading', { name: 'Getting started' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add your bills and debts/ })).toBeInTheDocument();
  });

  it('lists bills still unpaid from earlier paychecks, but not this one’s', () => {
    seedBudget();
    render(<PaycheckAlerts periodId="p2" isCurrent today="2026-12-20" />);
    expect(screen.queryByRole('heading', { name: 'Getting started' })).not.toBeInTheDocument();
    const overdue = screen.getByRole('region', { name: 'Still unpaid from earlier paychecks' });
    expect(
      within(overdue)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([expect.stringContaining('Phone'), expect.stringContaining('Water')]);
  });

  it('hides the overdue list when nothing earlier is unpaid or for other paychecks', () => {
    seedBudget();
    const { unmount } = render(<PaycheckAlerts periodId="p1" isCurrent today="2026-12-12" />);
    expect(
      screen.queryByRole('region', { name: 'Still unpaid from earlier paychecks' }),
    ).not.toBeInTheDocument();
    unmount();
    render(<PaycheckAlerts periodId="p2" isCurrent={false} today="2026-12-12" />);
    expect(
      screen.queryByRole('region', { name: 'Still unpaid from earlier paychecks' }),
    ).not.toBeInTheDocument();
  });

  function seedUneven() {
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
  }

  it('asks us to balance when a paycheck coming up soon is uneven', () => {
    seedUneven();
    render(<PaycheckAlerts periodId="p1" isCurrent today="2026-12-12" />);
    const banner = screen.getByRole('region', { name: 'Some paychecks are uneven' });
    expect(within(banner).getByRole('button', { name: 'Review' })).toBeInTheDocument();
  });

  it('hides the uneven reminder for this paycheck only, after saying where to find it', async () => {
    vi.useRealTimers();
    seedUneven();
    const user = userEvent.setup();
    const { unmount } = render(<PaycheckAlerts periodId="p1" isCurrent today="2026-12-12" />);
    await user.click(screen.getByRole('button', { name: 'Hide' }));
    const dialog = screen.getByRole('dialog', { name: 'Hide until your next paycheck?' });
    expect(dialog).toHaveTextContent('More › Balance my bills');
    await user.click(within(dialog).getByRole('button', { name: 'Hide' }));
    expect(
      screen.queryByRole('region', { name: 'Some paychecks are uneven' }),
    ).not.toBeInTheDocument();
    expect(usePreferencesStore.getState().balanceReminderHiddenForPeriodId).toBe('p1');
    unmount();
    usePreferencesStore.setState({ balanceReminderHiddenForPeriodId: 'p0' });
    render(<PaycheckAlerts periodId="p1" isCurrent today="2026-12-12" />);
    expect(screen.getByRole('region', { name: 'Some paychecks are uneven' })).toBeInTheDocument();
  });

  it('doesn’t ask us to balance when nothing can be evened out', () => {
    seedBudget();
    render(<PaycheckAlerts periodId="p1" isCurrent today="2026-12-12" />);
    expect(
      screen.queryByRole('region', { name: 'Some paychecks are uneven' }),
    ).not.toBeInTheDocument();
  });
});

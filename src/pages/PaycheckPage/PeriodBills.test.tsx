import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillOccurrence } from '../../data/schemas';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useCategoriesStore,
} from '../../data/stores/entityStores';
import { PeriodBills } from './PeriodBills';

const actions = vi.hoisted(() => ({
  markOccurrencePaid: vi.fn(),
  markOccurrenceUnpaid: vi.fn(),
  saveOccurrenceDetails: vi.fn(),
}));
vi.mock('../../data/stores/occurrenceActions', () => actions);
const billActions = vi.hoisted(() => ({ saveBill: vi.fn() }));
vi.mock('../../data/stores/billActions', () => billActions);
vi.mock('../../functions/createId', () => ({ createId: () => 'new-bill' }));

const periods = [{ id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' }];
const renderBills = (periodId = 'p1') =>
  render(<PeriodBills periodId={periodId} periods={periods} today="2026-12-12" />);
const bill = (id: string, extra: Record<string, unknown> = {}) => ({
  ...meta,
  id,
  name: id,
  type: 'bill' as const,
  categoryId: 'cat-internet',
  amountKind: 'fixed' as const,
  amountCents: 7500,
  autoPay: false,
  graceDays: 0,
  schedule: { kind: 'monthlyOnDay' as const, day: 10 },
  endDate: null,
  notes: '',
  active: true,
  paymentUrl: '',
  ...extra,
});

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const occurrence = (id: string, extra: Partial<BillOccurrence>): BillOccurrence => ({
  ...meta,
  id,
  itemId: 'net',
  itemKind: 'bill',
  name: 'Internet',
  categoryId: 'cat-internet',
  dueDate: '2026-12-10',
  originalDueDate: '2026-12-10',
  periodId: 'p1',
  plannedAmountCents: 7500,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  plannedPayoff: false,
  notes: '',
  ...extra,
});

describe('PeriodBills', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useBillsStore.setState({
      byId: {
        net: bill('net', { autoPay: true }),
        power: bill('power', { amountKind: 'estimated' }),
      },
    });
    useBillOccurrencesStore.setState({
      byId: {
        a: occurrence('a', {}),
        b: occurrence('b', { name: 'Trash', dueDate: '2026-12-15', plannedAmountCents: 3000 }),
        c: occurrence('c', { name: 'Phone', periodId: 'p2' }),
        d: occurrence('d', {
          itemId: 'power',
          name: 'Power',
          dueDate: '2026-12-16',
          plannedAmountCents: 12000,
          isPaid: true,
        }),
      },
    });
  });

  it('lists only this pay period’s bills with their total', () => {
    renderBills();
    expect(screen.getByText('$225.00')).toBeInTheDocument();
    expect(screen.getByText('Internet')).toBeInTheDocument();
    expect(screen.getByText('Trash')).toBeInTheDocument();
    expect(screen.queryByText('Phone')).not.toBeInTheDocument();
  });

  it('counts bills planned to be paid off in the total and labels them', () => {
    const trash = occurrence('b', {
      name: 'Trash',
      dueDate: '2026-12-15',
      plannedAmountCents: 3000,
      plannedPayoff: true,
    });
    useBillOccurrencesStore.setState((state) => ({ byId: { ...state.byId, b: trash } }));
    renderBills();
    expect(screen.getByText('$225.00')).toBeInTheDocument();
    expect(screen.getByText('Paying off')).toBeInTheDocument();
  });

  it('offers moving an unpaid bill from an ended paycheck to the current one', async () => {
    render(
      <PeriodBills
        periodId="p1"
        periods={[...periods, { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' }]}
        today="2026-12-20"
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'More for Trash' }));
    expect(screen.getByRole('menuitem', { name: /Move to current paycheck/ })).toBeInTheDocument();
  });

  it('flags unpaid bills past their due date as overdue', () => {
    renderBills();
    expect(screen.getAllByText('Overdue')).toHaveLength(1);
  });

  it('shows an empty message when nothing is due', () => {
    renderBills('p3');
    expect(screen.getByText('No bills in this pay period')).toBeInTheDocument();
  });

  it('marks a fixed bill paid from its check', async () => {
    renderBills();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark Trash paid' }));
    expect(actions.markOccurrencePaid).toHaveBeenCalledWith('b');
  });

  it('un-marks a paid bill from its check', async () => {
    renderBills();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark Power paid' }));
    expect(actions.markOccurrenceUnpaid).toHaveBeenCalledWith('d');
  });

  it('asks for the actual amount when marking an estimated bill paid', async () => {
    useBillOccurrencesStore.setState((state) => ({
      byId: {
        ...state.byId,
        d: occurrence('d', { itemId: 'power', name: 'Power', plannedAmountCents: 12000 }),
      },
    }));
    renderBills();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark Power paid' }));
    expect(actions.markOccurrencePaid).not.toHaveBeenCalled();
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('switch', { name: 'Paid' })).toBeChecked();
    expect(within(sheet).getByRole('textbox', { name: 'Amount paid' })).toHaveValue('120.00');
  });

  it('opens the details sheet when a row is tapped', async () => {
    renderBills();
    await userEvent.click(screen.getByRole('button', { name: /Trash/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Planned $30.00');
  });

  it('filters by paid, unpaid, and auto-pay, with counts', async () => {
    renderBills();
    await userEvent.click(screen.getByRole('radio', { name: 'Paid 1' }));
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('Power')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Auto-pay 2' }));
    expect(within(screen.getByRole('list')).queryByText('Power')).not.toBeInTheDocument();
  });

  it('filters to manual-pay bills, the ones without auto-pay', async () => {
    renderBills();
    await userEvent.click(screen.getByRole('radio', { name: 'Manual pay 1' }));
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('Power')).toBeInTheDocument();
  });

  it('finds bills by name or note, and by category', async () => {
    useCategoriesStore.setState({
      status: 'ready',
      byId: {
        'cat-internet': { ...meta, id: 'cat-internet', name: 'Utilities', archived: false },
        'cat-home': { ...meta, id: 'cat-home', name: 'Home', archived: false },
      },
    } as never);
    useBillOccurrencesStore.setState({
      byId: {
        ...useBillOccurrencesStore.getState().byId,
        b: occurrence('b', { name: 'Trash', categoryId: 'cat-home', notes: 'city pickup' }),
      },
    });
    renderBills();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search bills' }), 'pickup');
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await userEvent.click(screen.getByRole('button', { name: /Category/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Utilities' }));
    const list = screen.getByRole('list');
    expect(within(list).getByText('Internet')).toBeInTheDocument();
    expect(within(list).queryByText('Trash')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'All 2' })).toBeInTheDocument();
  });

  it('offers to move a bill to the next paycheck from its "more" menu', async () => {
    useBillOccurrencesStore.setState({ byId: { a: occurrence('a', {}) } });
    render(
      <PeriodBills
        periodId="p1"
        periods={[...periods, { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' }]}
        today="2026-12-12"
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'More for Internet' }));
    expect(screen.getByRole('menuitem', { name: /Move to next paycheck/ })).toBeInTheDocument();
  });

  it('only offers moving bills in an ended paycheck forward to the current one', async () => {
    useBillOccurrencesStore.setState({ byId: { a: occurrence('a', {}) } });
    render(
      <PeriodBills
        periodId="p1"
        periods={[...periods, { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' }]}
        today="2026-12-20"
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'More for Internet' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^Move to current paycheck/),
    ]);
  });

  it('points to bringing in old tabs when a past paycheck has no bills', () => {
    useBillOccurrencesStore.setState({ byId: {} });
    const { unmount } = render(<PeriodBills periodId="p1" periods={periods} today="2026-12-20" />);
    expect(screen.getByRole('link', { name: 'Bring in old pay-period tabs' })).toBeInTheDocument();
    unmount();
    renderBills();
    expect(
      screen.queryByRole('link', { name: 'Bring in old pay-period tabs' }),
    ).not.toBeInTheDocument();
  });

  it('adds a one-time bill due in this paycheck', async () => {
    useCategoriesStore.setState({
      status: 'ready',
      byId: { 'cat-home': { ...meta, id: 'cat-home', name: 'Home', archived: false } },
    } as never);
    renderBills();
    await userEvent.click(screen.getByRole('button', { name: 'Add one-time bill' }));
    expect(screen.getByLabelText('Due date')).toHaveValue('2026-12-12');
    await userEvent.type(screen.getByLabelText('Name'), 'Plumber');
    await userEvent.type(screen.getByLabelText('Amount'), '25000');
    await userEvent.click(screen.getByRole('button', { name: 'Add bill' }));
    expect(billActions.saveBill).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'new-bill',
        name: 'Plumber',
        type: 'bill',
        amountCents: 25000,
        categoryId: 'cat-home',
        schedule: { kind: 'once', date: '2026-12-12' },
        active: true,
        endDate: null,
      }),
    );
  });

  it('doesn’t offer one-time bills in a paycheck that has ended', () => {
    render(<PeriodBills periodId="p1" periods={periods} today="2027-01-05" />);
    expect(screen.queryByRole('button', { name: 'Add one-time bill' })).not.toBeInTheDocument();
  });
});

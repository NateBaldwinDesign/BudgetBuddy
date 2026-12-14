import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillOccurrence } from '../../data/schemas';
import { useAllowancesStore, useBillsStore, useDebtsStore } from '../../data/stores/entityStores';
import { toastQueue } from '../../components/Toast/toastQueue';
import { OccurrenceList } from './OccurrenceList';

const actions = vi.hoisted(() => ({
  markOccurrencePaid: vi.fn(),
  markOccurrenceUnpaid: vi.fn(),
  saveOccurrenceDetails: vi.fn(),
  moveOccurrenceToPeriod: vi.fn(() => Promise.resolve(null)),
  markPaidByPeriod: vi.fn(() => Promise.resolve(null)),
}));
vi.mock('../../data/stores/occurrenceActions', () => actions);
const spending = vi.hoisted(() => ({
  moveToAllowance: vi.fn(() =>
    Promise.resolve({ amountCents: 20000, categoryId: 'cat-fun', periodId: 'p0' }),
  ),
}));
vi.mock('../../data/stores/spendingActions', () => spending);

const periods = [
  { id: 'p0', startDate: '2026-11-20', endDate: '2026-12-03' },
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' },
];
const occurrence = (id: string, extra: Partial<BillOccurrence>): BillOccurrence => ({
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
  id,
  itemId: id,
  itemKind: 'bill',
  name: id,
  categoryId: 'cat-misc',
  dueDate: '2026-12-10',
  originalDueDate: '2026-12-10',
  periodId: 'p1',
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

describe('OccurrenceList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useBillsStore.setState({ byId: {} });
    useDebtsStore.setState({ byId: {} });
  });

  it('offers “Pay online” in the details when the bill or debt has a payment website', async () => {
    useBillsStore.setState({
      byId: { Water: { id: 'Water', paymentUrl: 'https://water.example.com/' } as never },
    });
    useDebtsStore.setState({
      byId: { Card: { id: 'Card', paymentUrl: 'https://card.example.com/' } as never },
    });
    render(
      <OccurrenceList
        occurrences={[occurrence('Water', {}), occurrence('Card', { itemKind: 'debt' })]}
        periods={periods}
        today="2026-12-04"
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^Card/ }));
    expect(screen.getByRole('link', { name: /Pay online/ })).toHaveAttribute(
      'href',
      'https://card.example.com/',
    );
  });

  it('shows exactly the payments it is given, from any pay period', () => {
    render(
      <OccurrenceList
        occurrences={[
          occurrence('Water', {}),
          occurrence('Phone', { periodId: 'p2', dueDate: '2026-12-20' }),
        ]}
        periods={periods}
        today="2026-12-12"
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });

  it('marks a payment paid from its check', async () => {
    render(
      <OccurrenceList
        occurrences={[occurrence('Water', {})]}
        periods={periods}
        today="2026-12-12"
      />,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark Water paid' }));
    expect(actions.markOccurrencePaid).toHaveBeenCalledWith('Water');
  });

  describe('moving a bill', () => {
    const renderMovable = (extra: Partial<BillOccurrence> = {}) =>
      render(
        <OccurrenceList
          occurrences={[occurrence('Water', extra)]}
          periods={periods}
          today="2026-12-12"
          canMove
        />,
      );

    it('has no "more" menu unless moving is turned on', () => {
      render(
        <OccurrenceList
          occurrences={[occurrence('Water', {})]}
          periods={periods}
          today="2026-12-12"
        />,
      );
      expect(screen.queryByRole('button', { name: 'More for Water' })).not.toBeInTheDocument();
    });

    it('moves a bill to the next paycheck and says so', async () => {
      const add = vi.spyOn(toastQueue, 'add');
      renderMovable({ dueDate: '2026-12-20' });
      await userEvent.click(screen.getByRole('button', { name: 'More for Water' }));
      await userEvent.click(screen.getByRole('menuitem', { name: /Move to next paycheck/ }));
      expect(actions.moveOccurrenceToPeriod).toHaveBeenCalledWith('Water', 'p2');
      await vi.waitFor(() =>
        expect(add).toHaveBeenCalledWith(
          { message: 'Moved Water to the Dec 18 paycheck' },
          expect.anything(),
        ),
      );
    });

    it('warns when the next paycheck would pay it late', async () => {
      renderMovable({ dueDate: '2026-12-10' });
      await userEvent.click(screen.getByRole('button', { name: 'More for Water' }));
      expect(screen.getByRole('menuitem', { name: /Move to next paycheck/ })).toHaveTextContent(
        'Would be paid late',
      );
    });

    it('keeps a paid bill from moving', async () => {
      renderMovable({ isPaid: true });
      await userEvent.click(screen.getByRole('button', { name: 'More for Water' }));
      const item = screen.getByRole('menuitem', { name: /Move to next paycheck/ });
      expect(item).toHaveAttribute('aria-disabled', 'true');
      expect(item).toHaveTextContent('Unmark paid to move it');
    });

    describe('when the previous paycheck has already ended', () => {
      it('offers "Paid by previous paycheck" instead of moving there', async () => {
        renderMovable();
        await userEvent.click(screen.getByRole('button', { name: 'More for Water' }));
        expect(
          screen.queryByRole('menuitem', { name: /Move to previous paycheck/ }),
        ).not.toBeInTheDocument();
        expect(
          screen.getByRole('menuitem', { name: /Paid by previous paycheck/ }),
        ).toHaveTextContent('Nov 20');
      });

      it('moves it there, marks it paid, and says so', async () => {
        const add = vi.spyOn(toastQueue, 'add');
        renderMovable();
        await userEvent.click(screen.getByRole('button', { name: 'More for Water' }));
        await userEvent.click(screen.getByRole('menuitem', { name: /Paid by previous paycheck/ }));
        expect(actions.markPaidByPeriod).toHaveBeenCalledWith('Water', 'p0');
        await vi.waitFor(() =>
          expect(add).toHaveBeenCalledWith(
            { message: 'Marked Water paid by the Nov 20 paycheck' },
            expect.anything(),
          ),
        );
      });

      it('is available even for a bill already marked paid', async () => {
        renderMovable({ isPaid: true });
        await userEvent.click(screen.getByRole('button', { name: 'More for Water' }));
        expect(
          screen.getByRole('menuitem', { name: /Paid by previous paycheck/ }),
        ).not.toHaveAttribute('aria-disabled');
      });
    });

    it('still offers moving to the previous paycheck when it hasn’t ended', async () => {
      render(
        <OccurrenceList
          occurrences={[occurrence('Water', { periodId: 'p2', dueDate: '2026-12-20' })]}
          periods={periods}
          today="2026-12-12"
          canMove
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'More for Water' }));
      expect(
        screen.getByRole('menuitem', { name: /Move to previous paycheck/ }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('menuitem', { name: /Paid by previous paycheck/ }),
      ).not.toBeInTheDocument();
    });
  });

  describe('planned expenses', () => {
    const datePlan = {
      updatedAt: '2026-12-01T00:00:00.000Z',
      updatedBy: 'nate@example.com',
      deleted: false,
      id: 'Date',
      name: 'Date',
      type: 'plannedExpense' as const,
      categoryId: 'cat-fun',
      amountKind: 'fixed' as const,
      amountCents: 20000,
      autoPay: false,
      graceDays: 0,
      schedule: { kind: 'once' as const, date: '2026-11-25' },
      endDate: null,
      notes: '',
      active: true,
      paymentUrl: '',
    };

    it('can be made an allowance you pick, even in an ended paycheck', async () => {
      useBillsStore.setState({ byId: { Date: datePlan } });
      useAllowancesStore.setState({
        byId: {
          fun: {
            updatedAt: '2026-12-01T00:00:00.000Z',
            updatedBy: 'nate@example.com',
            deleted: false,
            id: 'fun',
            name: 'Fun money',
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
      const add = vi.spyOn(toastQueue, 'add');
      render(
        <OccurrenceList
          occurrences={[occurrence('Date', { periodId: 'p0', dueDate: '2026-11-25' })]}
          periods={periods}
          today="2026-12-12"
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'More for Date' }));
      await userEvent.click(screen.getByRole('menuitem', { name: /Make it an allowance/ }));
      expect(screen.getByRole('button', { name: 'New allowance: Date' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Fun money' }));
      expect(spending.moveToAllowance).toHaveBeenCalledWith('Date', 'fun');
      await vi.waitFor(() =>
        expect(add).toHaveBeenCalledWith(
          { message: 'Moved Date into the Nov 20 paycheck’s allowance' },
          expect.anything(),
        ),
      );
    });

    it('is not offered for regular bills', async () => {
      render(
        <OccurrenceList
          occurrences={[occurrence('Water', {})]}
          periods={periods}
          today="2026-12-12"
          canMove
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'More for Water' }));
      expect(
        screen.queryByRole('menuitem', { name: /Make it an allowance/ }),
      ).not.toBeInTheDocument();
    });
  });
  describe('in a paycheck that has ended', () => {
    const renderPast = (extra: Partial<BillOccurrence>) =>
      render(
        <OccurrenceList
          occurrences={[occurrence('Gym', { periodId: 'p0', dueDate: '2026-11-25', ...extra })]}
          periods={periods}
          today="2026-12-12"
          currentPeriod={periods[1]}
        />,
      );

    it('moves an unpaid bill to the current paycheck and says so', async () => {
      const add = vi.spyOn(toastQueue, 'add');
      renderPast({});
      await userEvent.click(screen.getByRole('button', { name: 'More for Gym' }));
      await userEvent.click(screen.getByRole('menuitem', { name: /Move to current paycheck/ }));
      expect(actions.moveOccurrenceToPeriod).toHaveBeenCalledWith('Gym', 'p1');
      await vi.waitFor(() =>
        expect(add).toHaveBeenCalledWith(
          { message: 'Moved Gym to the Dec 4 paycheck' },
          expect.anything(),
        ),
      );
    });

    it('works for bills brought in from the old sheet', async () => {
      renderPast({ itemId: 'hist-gym' });
      await userEvent.click(screen.getByRole('button', { name: 'More for Gym' }));
      expect(
        screen.getByRole('menuitem', { name: /Move to current paycheck/ }),
      ).toBeInTheDocument();
    });

    it('isn’t offered for a paid bill', () => {
      renderPast({ isPaid: true, paidDate: '2026-11-25' });
      expect(screen.queryByRole('button', { name: 'More for Gym' })).not.toBeInTheDocument();
    });
  });
});

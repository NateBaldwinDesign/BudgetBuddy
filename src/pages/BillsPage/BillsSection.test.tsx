import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useBillsStore, useCategoriesStore } from '../../data/stores/entityStores';
import { BillsSection } from './BillsSection';

const actions = vi.hoisted(() => ({
  saveBill: vi.fn(),
  removeBill: vi.fn(),
  hasFutureUnpaidOccurrences: vi.fn(),
}));
vi.mock('../../data/stores/billActions', () => actions);

const meta = {
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const internet = {
  ...meta,
  id: 'net',
  name: 'Internet',
  type: 'bill',
  categoryId: 'cat-internet',
  amountKind: 'fixed',
  amountCents: 7500,
  autoPay: true,
  graceDays: 5,
  schedule: { kind: 'monthlyOnDay', day: 10 },
  endDate: null,
  notes: '',
  active: true,
} as const;

describe('BillsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useBillsStore.setState({ byId: {} });
    useCategoriesStore.setState({
      byId: {
        'cat-internet': {
          ...meta,
          id: 'cat-internet',
          name: 'Internet',
          archived: false,
          flexible: false,
        },
      },
    });
  });

  it('explains what to do when there are no bills', () => {
    render(<BillsSection />);
    expect(screen.getByText('No bills yet')).toBeInTheDocument();
  });

  it('hides the stand-in items kept for past paychecks', () => {
    useBillsStore.setState({
      byId: {
        'hist-item-water-manual-bill': {
          ...internet,
          id: 'hist-item-water-manual-bill',
          name: 'Water',
        },
      },
    });
    render(<BillsSection />);
    expect(screen.getByText('No bills yet')).toBeInTheDocument();
  });

  it('lists bills with category, schedule, and auto-pay', () => {
    useBillsStore.setState({ byId: { net: internet } });
    render(<BillsSection />);
    expect(screen.getByText('Internet · Monthly on the 10th · Auto-pay')).toBeInTheDocument();
    expect(screen.getByText('$75.00')).toBeInTheDocument();
  });

  it('adds a bill', async () => {
    render(<BillsSection />);
    await userEvent.click(screen.getByRole('button', { name: 'Add bill' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Trash');
    await userEvent.type(within(dialog).getByLabelText('Amount'), '30');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add bill' }));
    expect(actions.saveBill).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Trash', amountCents: 3000, categoryId: 'cat-internet' }),
    );
  });

  it('asks whether to update future unpaid bills after a change', async () => {
    actions.hasFutureUnpaidOccurrences.mockReturnValue(true);
    useBillsStore.setState({ byId: { net: internet } });
    render(<BillsSection />);
    await userEvent.click(screen.getByRole('button', { name: /Internet/ }));
    const amount = within(screen.getByRole('dialog')).getByLabelText('Amount');
    await userEvent.clear(amount);
    await userEvent.type(amount, '80');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(actions.saveBill).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Keep them as they are' }));
    expect(actions.saveBill).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'net', amountCents: 8000 }),
      { updateFuture: false },
    );
  });

  it('saves notes-only changes without asking', async () => {
    actions.hasFutureUnpaidOccurrences.mockReturnValue(true);
    useBillsStore.setState({ byId: { net: internet } });
    render(<BillsSection />);
    await userEvent.click(screen.getByRole('button', { name: /Internet/ }));
    await userEvent.type(
      within(screen.getByRole('dialog')).getByLabelText('Notes (optional)'),
      'Fiber',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(actions.saveBill).toHaveBeenCalledWith(expect.objectContaining({ notes: 'Fiber' }));
  });

  describe('search and filters', () => {
    beforeEach(() => {
      useBillsStore.setState({
        byId: {
          net: internet,
          tires: {
            ...internet,
            id: 'tires',
            name: 'New tires',
            type: 'plannedExpense',
            autoPay: false,
            schedule: { kind: 'once', date: '2027-03-01' },
            notes: 'Costco',
          },
        },
      });
    });

    const listed = () =>
      within(screen.getByRole('list'))
        .getAllByRole('button')
        .map((row) => row.textContent);

    it('narrows the list as you type, including notes', async () => {
      const user = userEvent.setup();
      render(<BillsSection />);
      await user.type(screen.getByRole('searchbox', { name: 'Search bills' }), 'costco');
      expect(listed()).toEqual([expect.stringContaining('New tires')]);
      expect(screen.getByText('Showing 1 of 2')).toBeInTheDocument();
    });

    it('filters by type and pay method', async () => {
      const user = userEvent.setup();
      render(<BillsSection />);
      await user.click(screen.getByRole('radio', { name: 'Planned expenses' }));
      expect(listed()).toEqual([expect.stringContaining('New tires')]);
      await user.click(screen.getByRole('radio', { name: 'Auto-pay' }));
      expect(screen.getByText('No bills match')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(listed()).toHaveLength(2);
    });
  });
});

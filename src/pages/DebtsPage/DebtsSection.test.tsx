import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useBillOccurrencesStore,
  useCategoriesStore,
  useDebtsStore,
} from '../../data/stores/entityStores';
import { DebtsSection } from './DebtsSection';

const actions = vi.hoisted(() => ({
  saveDebt: vi.fn(),
  removeDebt: vi.fn(),
  hasFutureUnpaidOccurrences: vi.fn(),
}));
vi.mock('../../data/stores/debtActions', () => actions);
vi.mock('../../data/stores/billActions', () => actions);
const categoryActions = vi.hoisted(() => ({
  ensureDebtsCategory: vi.fn(() => Promise.resolve('cat-debts')),
}));
vi.mock('../../data/stores/categoryActions', () => categoryActions);

const meta = {
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const car = {
  ...meta,
  id: 'car',
  name: 'Car loan',
  categoryId: 'cat-car',
  amountKind: 'fixed',
  autoPay: false,
  graceDays: 0,
  schedule: { kind: 'monthlyOnDay', day: 10 },
  endDate: null,
  notes: '',
  active: true,
  paymentUrl: '',
  balanceCents: 1_000_000,
  aprPercent: 6,
  minimumPaymentCents: 30_000,
  plannedPaymentCents: 50_000,
} as const;

describe('DebtsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useDebtsStore.setState({ byId: {} });
    useBillOccurrencesStore.setState({ byId: {} });
    useCategoriesStore.setState({
      byId: {
        'cat-car': {
          ...meta,
          id: 'cat-car',
          name: 'Car payment',
          archived: false,
        },
      },
    });
  });

  it('explains what to do when there are no debts', () => {
    render(<DebtsSection />);
    expect(screen.getByText('No debts yet')).toBeInTheDocument();
  });

  it('shows each debt’s balance and how much is paid down', () => {
    useDebtsStore.setState({ byId: { car } });
    useBillOccurrencesStore.setState({
      byId: {
        car_1: {
          ...meta,
          id: 'car_1',
          itemId: 'car',
          itemKind: 'debt',
          name: 'Car loan',
          categoryId: 'cat-car',
          periodId: 'pay-2026-12-04',
          dueDate: '2026-12-10',
          originalDueDate: '2026-12-10',
          plannedAmountCents: 50_000,
          actualAmountCents: null,
          isPaid: true,
          paidDate: '2026-12-10',
          paidBy: 'nate@example.com',
          locked: false,
          plannedPayoff: false,
          notes: '',
        },
      },
    });
    render(<DebtsSection />);
    expect(screen.getByText('$10,000.00 left')).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Car loan' })).toHaveAttribute(
      'aria-valuetext',
      '$500.00 of $10,500.00 paid',
    );
  });

  it('adds a debt', async () => {
    render(<DebtsSection />);
    await userEvent.click(screen.getByRole('button', { name: 'Add debt' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Student loan');
    await userEvent.type(within(dialog).getByLabelText('Balance owed'), '500000');
    await userEvent.type(within(dialog).getByLabelText('Interest rate (APR %)'), '4');
    await userEvent.type(within(dialog).getByLabelText('Minimum payment'), '10000');
    await userEvent.type(within(dialog).getByLabelText('Planned payment'), '15000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add debt' }));
    await vi.waitFor(() => expect(actions.saveDebt).toHaveBeenCalled());
    expect(actions.saveDebt).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Student loan',
        categoryId: 'cat-debts',
        balanceCents: 500_000,
        aprPercent: 4,
        plannedPaymentCents: 15_000,
        endDate: null,
      }),
    );
  });

  it('asks whether to update future unpaid payments after a change', async () => {
    actions.hasFutureUnpaidOccurrences.mockReturnValue(true);
    useDebtsStore.setState({ byId: { car } });
    render(<DebtsSection />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Car loan' }));
    const planned = within(screen.getByRole('dialog')).getByLabelText('Planned payment');
    await userEvent.clear(planned);
    await userEvent.type(planned, '60000');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(actions.saveDebt).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Update future payments' }));
    expect(actions.saveDebt).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'car', plannedPaymentCents: 60_000, categoryId: 'cat-car' }),
      { updateFuture: true },
    );
  });

  it('removes a debt', async () => {
    useDebtsStore.setState({ byId: { car } });
    render(<DebtsSection />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Car loan' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(actions.removeDebt).toHaveBeenCalledWith('car');
  });

  it('searches debts and filters by pay method, without a Type filter', async () => {
    useDebtsStore.setState({
      byId: { car, card: { ...car, id: 'card', name: 'Visa card', autoPay: true } },
    });
    const user = userEvent.setup();
    render(<DebtsSection />);
    expect(screen.queryByRole('radiogroup', { name: 'Type' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Category/ })).not.toBeInTheDocument();
    await user.type(screen.getByRole('searchbox', { name: 'Search debts' }), 'visa');
    expect(screen.getByText('Showing 1 of 2')).toBeInTheDocument();
    expect(screen.queryByText('Car loan')).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Pay myself' }));
    expect(screen.getByText('No debts match')).toBeInTheDocument();
  });
});

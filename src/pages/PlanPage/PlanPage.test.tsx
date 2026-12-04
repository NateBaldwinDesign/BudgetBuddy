import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useIncomeSourcesStore } from '../../data/stores/entityStores';
import { PlanPage } from './PlanPage';

const actions = vi.hoisted(() => ({ saveIncomeSource: vi.fn(), removeIncomeSource: vi.fn() }));
vi.mock('../../data/stores/payPeriodActions', () => actions);
const navigate = vi.hoisted(() => vi.fn());
vi.mock('wouter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('wouter')>()),
  useLocation: () => ['/plan', navigate],
}));

const paycheck = {
  id: 'pay',
  name: 'Nate paycheck',
  source: 'paycheck',
  amountCents: 320000,
  schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
  endDate: null,
  notes: '',
  active: true,
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
} as const;

describe('PlanPage income', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useIncomeSourcesStore.setState({ byId: {} });
  });

  it('explains what to do when there is no income', () => {
    render(<PlanPage />);
    expect(screen.getByText('No income yet')).toBeInTheDocument();
  });

  it('lists income with its schedule', () => {
    useIncomeSourcesStore.setState({ byId: { pay: paycheck } });
    render(<PlanPage />);
    expect(screen.getByText('Nate paycheck')).toBeInTheDocument();
    expect(screen.getByText('Paycheck · Every 2 weeks')).toBeInTheDocument();
    expect(screen.getByText('$3,200.00')).toBeInTheDocument();
  });

  it('adds income from the sheet', async () => {
    render(<PlanPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Add income' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Bakery');
    await userEvent.type(within(dialog).getByLabelText('Usual amount'), '50');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add income' }));
    expect(actions.saveIncomeSource).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Bakery', amountCents: 5000, active: true }),
    );
  });

  it('edits and deletes existing income', async () => {
    useIncomeSourcesStore.setState({ byId: { pay: paycheck } });
    render(<PlanPage />);
    await userEvent.click(screen.getByRole('button', { name: /Nate paycheck/ }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    );
    expect(actions.removeIncomeSource).toHaveBeenCalledWith('pay');
  });
});

describe('PlanPage balancing', () => {
  it('opens the bill balancing suggestion', async () => {
    render(<PlanPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Balance my bills' }));
    expect(navigate).toHaveBeenCalledWith('/plan/balance');
  });
});

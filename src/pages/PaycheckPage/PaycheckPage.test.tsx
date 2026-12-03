import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IncomeEntry, PayPeriod } from '../../data/schemas';
import { useIncomeEntriesStore, usePayPeriodsStore } from '../../data/stores/entityStores';
import { PaycheckPage } from './PaycheckPage';

const actions = vi.hoisted(() => ({ addOneOffIncome: vi.fn(), editIncomePayment: vi.fn() }));
vi.mock('../../data/stores/payPeriodActions', () => actions);

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const period = (startDate: string, endDate: string): PayPeriod => ({
  ...meta,
  id: `pay-${startDate}`,
  startDate,
  endDate,
  leftoverChoice: null,
  leftoverAmountCents: null,
  status: 'open',
});
const paycheck: IncomeEntry = {
  ...meta,
  id: 'pay_2026-12-18',
  sourceId: 'pay',
  source: 'paycheck',
  name: 'Nate paycheck',
  date: '2026-12-18',
  periodId: 'pay-2026-12-18',
  expectedCents: 320000,
  actualCents: null,
  isReceived: false,
  notes: '',
};

describe('PaycheckPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 20));
    vi.clearAllMocks();
    usePayPeriodsStore.setState({
      byId: {
        a: period('2026-12-04', '2026-12-17'),
        b: period('2026-12-18', '2026-12-31'),
      },
    });
    useIncomeEntriesStore.setState({ byId: { [paycheck.id]: paycheck } });
  });
  afterEach(() => vi.useRealTimers());

  it('opens on the pay period containing today, with its income', () => {
    render(<PaycheckPage />);
    expect(screen.getByText('Dec 18 – Dec 31')).toBeInTheDocument();
    const switcher = screen.getByRole('navigation', { name: 'Pay periods' });
    expect(within(switcher).getByText('This paycheck')).toBeInTheDocument();
    expect(screen.getByText('Nate paycheck')).toBeInTheDocument();
    const moneyIn = screen.getByRole('region', { name: 'Money in' });
    expect(within(moneyIn).getAllByText('$3,200.00')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('On track');
  });

  it('switches to another pay period', async () => {
    render(<PaycheckPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Previous pay period' }));
    expect(screen.getByText('No income in this pay period')).toBeInTheDocument();
  });

  it('edits one payment and shows a problem with the date', async () => {
    actions.editIncomePayment.mockResolvedValue('Pick a date before the Jan 1 paycheck.');
    render(<PaycheckPage />);
    await userEvent.click(screen.getByRole('button', { name: /Nate paycheck/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Changes apply to this payment only.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('switch', { name: 'Received' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(actions.editIncomePayment).toHaveBeenCalledWith('pay_2026-12-18', {
      date: '2026-12-18',
      amountCents: 320000,
      isReceived: true,
    });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Pick a date before');
  });

  it('adds one-off income dated today', async () => {
    actions.addOneOffIncome.mockResolvedValue(null);
    render(<PaycheckPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Add one-off income' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Venmo from Mom');
    await userEvent.type(within(dialog).getByLabelText('Amount'), '25');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add income' }));
    expect(actions.addOneOffIncome).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Venmo from Mom', date: '2026-12-20', amountCents: 2500 }),
    );
  });

  it('explains when there are no pay periods yet', () => {
    usePayPeriodsStore.setState({ byId: {} });
    render(<PaycheckPage />);
    expect(screen.getByText('No pay periods yet')).toBeInTheDocument();
  });
});

import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IncomeEntry, PayPeriod } from '../../data/schemas';
import {
  useIncomeEntriesStore,
  useMoneyLocationsStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { peekRequestedPeriod, requestPeriod } from '../../data/stores/requestedPeriod';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { PaycheckPage } from './PaycheckPage';

const actions = vi.hoisted(() => ({ addOneOffIncome: vi.fn(), editIncomePayment: vi.fn() }));
vi.mock('../../data/stores/payPeriodActions', () => actions);
const correction = vi.hoisted(() => ({ saveBalanceCorrection: vi.fn() }));
vi.mock('../../data/stores/balanceCorrectionActions', () => correction);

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
  carryoverCents: null,
  balanceCorrectionCents: null,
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

const renderMoneyIn = () =>
  render(
    <Router hook={memoryLocation({ path: '/paycheck/money-in' }).hook}>
      <PaycheckPage />
    </Router>,
  );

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
    renderMoneyIn();
    expect(screen.getByText('Dec 18 – Dec 31')).toBeInTheDocument();
    const switcher = screen.getByRole('navigation', { name: 'Pay periods' });
    expect(within(switcher).getByText('This paycheck')).toBeInTheDocument();
    const moneyIn = screen.getByRole('region', { name: 'Money in' });
    expect(within(moneyIn).getByText('Nate paycheck')).toBeInTheDocument();
    expect(within(moneyIn).getAllByText('$3,200.00')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('Plan balances');
  });

  it('opens an expected-income reminder without marking it received', async () => {
    renderMoneyIn();
    await userEvent.click(screen.getByRole('button', { name: /Still to do/ }));
    const tasks = screen.getByRole('region', { name: 'Money to receive' });
    await userEvent.click(within(tasks).getByRole('button', { name: /Nate paycheck/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('switch', { name: 'Received' })).not.toBeChecked();
    expect(actions.editIncomePayment).not.toHaveBeenCalled();
  });

  it('lists unfinished items from an earlier paycheck on the current paycheck', async () => {
    const refund: IncomeEntry = {
      ...paycheck,
      id: 'refund',
      name: 'Refund',
      date: '2026-12-10',
      periodId: 'pay-2026-12-04',
      expectedCents: 4000,
    };
    useIncomeEntriesStore.setState({ byId: { [paycheck.id]: paycheck, refund } });
    renderMoneyIn();
    await userEvent.click(screen.getByRole('button', { name: /Still to do · 2 items/ }));
    const tasks = screen.getByRole('region', { name: 'Money to receive' });
    expect(within(tasks).getByRole('button', { name: /Refund/ })).toHaveTextContent(
      'From Dec 4 paycheck',
    );
    expect(
      screen.queryByRole('button', { name: 'Unfinished items from earlier paychecks' }),
    ).not.toBeInTheDocument();
  });

  it('marks each payment as received or expected, and notes money not received yet', () => {
    useIncomeEntriesStore.setState({
      byId: {
        [paycheck.id]: paycheck,
        bonus: { ...paycheck, id: 'bonus', name: 'Bonus', expectedCents: 5000, isReceived: true },
      },
    });
    renderMoneyIn();
    const moneyIn = screen.getByRole('region', { name: 'Money in' });
    const [first, second] = within(moneyIn).getAllByRole('listitem');
    expect(first).toHaveTextContent(/Nate paycheck.*Expected/);
    expect(second).toHaveTextContent(/Bonus.*Received/);
    expect(screen.getByText('Includes $3,200.00 not received yet')).toBeInTheDocument();
  });

  it('takes spending over an allowance out of what is left in the paycheck', () => {
    useSpendingLimitsStore.setState({
      byId: {
        business: {
          ...meta,
          id: 'business',
          allowanceId: 'business',
          amountCents: 0,
          periodId: null,
        },
      },
    });
    usePurchasesStore.setState({
      byId: {
        lunch: {
          ...meta,
          id: 'lunch',
          date: '2026-12-19',
          amountCents: 16300,
          allowanceId: 'business',
          periodId: 'pay-2026-12-18',
          note: '',
          enteredBy: '',
          miniBudgetLineId: null,
          merchant: '',
          splitId: null,
        },
      },
    });
    renderMoneyIn();
    const summary = screen.getByRole('region', { name: 'Pay period summary' });
    expect(within(summary).getByText('Overages')).toBeInTheDocument();
    expect(within(summary).getByText('-$163.00')).toBeInTheDocument();
    expect(within(summary).getAllByText('$3,037.00').length).toBeGreaterThan(0);
    useSpendingLimitsStore.setState({ byId: {} });
    usePurchasesStore.setState({ byId: {} });
  });

  it('opens on a pay period another page asked for, once', () => {
    requestPeriod('pay-2026-12-04');
    const { unmount } = renderMoneyIn();
    expect(screen.getByText('Dec 4 – Dec 17')).toBeInTheDocument();
    expect(peekRequestedPeriod()).toBeNull();
    unmount();
    renderMoneyIn();
    expect(screen.getByText('Dec 18 – Dec 31')).toBeInTheDocument();
  });

  it('switches to a paycheck to review with its Still to do list open, even when already showing', () => {
    renderMoneyIn();
    expect(screen.getByText('Dec 18 – Dec 31')).toBeInTheDocument();

    act(() => requestPeriod('pay-2026-12-04', { reviewTasks: true }));

    expect(screen.getByText('Dec 4 – Dec 17')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Still to do/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(peekRequestedPeriod()).toBeNull();
  });

  it('shows where our money was for a past paycheck with saved balances', async () => {
    useMoneyLocationsStore.setState({
      byId: {
        now: {
          ...meta,
          id: 'now',
          nickname: 'Checking',
          balanceCents: 100,
          periodId: null,
          countsTowardBudget: true,
        },
        old: {
          ...meta,
          id: 'old',
          nickname: 'Savings',
          balanceCents: 30025,
          periodId: 'pay-2026-12-04',
          countsTowardBudget: true,
        },
      },
    });
    renderMoneyIn();
    expect(screen.queryByRole('region', { name: 'Where our money was' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous pay period' }));
    const balances = screen.getByRole('region', { name: 'Where our money was' });
    expect(within(balances).getByText('Savings')).toBeInTheDocument();
    expect(within(balances).getByText('$300.25')).toBeInTheDocument();
    expect(within(balances).queryByText('Checking')).not.toBeInTheDocument();
  });

  it('lets us fix the amount from last paycheck', async () => {
    const current = period('2026-12-18', '2026-12-31');
    usePayPeriodsStore.setState({
      byId: { a: period('2026-12-04', '2026-12-17'), [current.id]: current },
    });
    useIncomeEntriesStore.setState({
      byId: {
        old: {
          ...paycheck,
          id: 'old',
          date: '2026-12-04',
          periodId: 'pay-2026-12-04',
          expectedCents: 50000,
        },
      },
    });
    renderMoneyIn();
    const summary = screen.getByText('From last paycheck').closest('div') as HTMLElement;
    expect(within(summary).getByText('$500.00')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Fix amount' }));
    const field = screen.getByRole('textbox', { name: /Amount from last paycheck/ });
    await userEvent.clear(field);
    await userEvent.type(field, '-2000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() =>
      expect(usePayPeriodsStore.getState().byId[current.id]?.carryoverCents).toBe(-2000),
    );
    expect(await screen.findByText('You entered this. Our estimate: $500.00')).toBeInTheDocument();
  });

  it('switches to another pay period', async () => {
    renderMoneyIn();
    await userEvent.click(screen.getByRole('button', { name: 'Previous pay period' }));
    expect(screen.getByText('No income in this pay period')).toBeInTheDocument();
  });

  it('edits one payment and shows a problem with the date', async () => {
    actions.editIncomePayment.mockResolvedValue('Pick a date before the Jan 1 paycheck.');
    renderMoneyIn();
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
    renderMoneyIn();
    await userEvent.click(screen.getByRole('button', { name: 'Add one-off income' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Venmo from Mom');
    await userEvent.type(within(dialog).getByLabelText('Amount'), '2500');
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

  describe('tabs', () => {
    const renderAt = (path: string) => {
      const location = memoryLocation({ path, record: true });
      render(
        <Router hook={location.hook}>
          <PaycheckPage />
        </Router>,
      );
      return location;
    };

    it('has Money in, Bills, Allowances, and Purchases tabs, opening on Bills', () => {
      renderAt('/paycheck');
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Money in',
        'Bills',
        'Allowances',
        'Purchases',
      ]);
      expect(screen.getByRole('tab', { name: 'Bills' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.queryByRole('region', { name: 'Money in' })).not.toBeInTheDocument();
    });

    it('opens on Money in from its own address', async () => {
      const location = renderAt('/paycheck');
      await userEvent.click(screen.getByRole('tab', { name: 'Money in' }));
      expect(location.history.at(-1)).toBe('/paycheck/money-in');
      expect(screen.getByRole('region', { name: 'Money in' })).toBeInTheDocument();
    });

    it('opens on Allowances from its own address, keeping the paycheck summary above', () => {
      renderAt('/paycheck/allowances');
      expect(screen.getByRole('tab', { name: 'Allowances' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(screen.getByRole('region', { name: 'Everyday spending' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Purchases' })).not.toBeInTheDocument();
      expect(screen.getByText('Dec 18 – Dec 31')).toBeInTheDocument();
    });

    it('opens on Purchases from its own address', () => {
      renderAt('/paycheck/purchases');
      expect(screen.getByRole('tab', { name: 'Purchases' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(screen.getByRole('region', { name: 'Purchases' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Everyday spending' })).not.toBeInTheDocument();
    });

    it('sends the old Spending address to Allowances', () => {
      renderAt('/paycheck/spending');
      expect(screen.getByRole('tab', { name: 'Allowances' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('switches tabs and keeps the chosen pay period', async () => {
      const location = renderAt('/paycheck');
      const switcher = screen.getByRole('navigation', { name: 'Pay periods' });
      await userEvent.click(within(switcher).getByRole('button', { name: /Previous/ }));
      await userEvent.click(screen.getByRole('tab', { name: 'Purchases' }));
      expect(location.history.at(-1)).toBe('/paycheck/purchases');
      expect(screen.getByText('Dec 4 – Dec 17')).toBeInTheDocument();
    });

    it('has the floating Add button on every tab, which can add money in', async () => {
      renderAt('/paycheck/purchases');
      await userEvent.click(screen.getByRole('button', { name: 'Add' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Money in' }));
      expect(screen.getByRole('dialog', { name: 'Add one-off income' })).toBeInTheDocument();
    });
  });

  describe('balance correction', () => {
    it('offers to apply one when there is none', async () => {
      renderMoneyIn();
      const row = screen.getByRole('region', { name: 'Balance correction' });
      expect(row).toHaveTextContent('None');
      await userEvent.click(within(row).getByRole('button', { name: 'Apply correction' }));
      const dialog = screen.getByRole('dialog', { name: 'Balance correction' });
      await userEvent.click(within(dialog).getByRole('radio', { name: 'Less than expected' }));
      await userEvent.type(within(dialog).getByRole('textbox', { name: 'Amount' }), '5000');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(correction.saveBalanceCorrection).toHaveBeenCalledWith('pay-2026-12-18', -5000);
    });

    it('shows the amount, lets us remove it, and carries it into later paychecks', async () => {
      usePayPeriodsStore.setState({
        byId: {
          'pay-2026-12-04': {
            ...period('2026-12-04', '2026-12-17'),
            balanceCorrectionCents: 10000,
          },
          'pay-2026-12-18': {
            ...period('2026-12-18', '2026-12-31'),
            balanceCorrectionCents: -2500,
          },
        },
      });
      renderMoneyIn();
      const row = screen.getByRole('region', { name: 'Balance correction' });
      expect(row).toHaveTextContent('$25.00 less');
      const summary = screen.getByRole('region', { name: 'Pay period summary' });
      expect(within(summary).getByText('From last paycheck').nextSibling).toHaveTextContent(
        '$100.00',
      );
      await userEvent.click(within(row).getByRole('button', { name: 'Edit correction' }));
      const dialog = screen.getByRole('dialog', { name: 'Balance correction' });
      expect(within(dialog).getByRole('radio', { name: 'Less than expected' })).toBeChecked();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Remove correction' }));
      expect(correction.saveBalanceCorrection).toHaveBeenCalledWith('pay-2026-12-18', null);
    });
  });
});

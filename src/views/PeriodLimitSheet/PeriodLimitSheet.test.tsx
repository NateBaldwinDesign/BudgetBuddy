import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpendingLimit } from '../../data/schemas';
import { useSpendingLimitsStore } from '../../data/stores/entityStores';
import { PeriodLimitSheet } from './PeriodLimitSheet';

const actions = vi.hoisted(() => ({ saveSpendingLimit: vi.fn() }));
vi.mock('../../data/stores/spendingActions', () => actions);

const PERIOD = 'pay-2026-12-18';
const limit = (periodId: string | null, amountCents: number): SpendingLimit => ({
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
  id: `limit_food_${periodId ?? 'all'}`,
  allowanceId: 'food',
  periodId,
  amountCents,
});
const setLimits = (...limits: SpendingLimit[]) =>
  useSpendingLimitsStore.setState({ byId: Object.fromEntries(limits.map((row) => [row.id, row])) });

const renderSheet = () => {
  const onClose = vi.fn();
  render(
    <PeriodLimitSheet
      allowance={{ id: 'food', name: 'Groceries' }}
      periodId={PERIOD}
      periodLabel="Dec 18"
      onClose={onClose}
    />,
  );
  return onClose;
};
const amountField = () => screen.getByRole('textbox', { name: /Groceries/ });

describe('PeriodLimitSheet', () => {
  beforeEach(() => {
    actions.saveSpendingLimit.mockReset().mockResolvedValue(undefined);
    setLimits();
  });

  it('starts from the usual amount and saves a new amount for this paycheck only', async () => {
    setLimits(limit(null, 40000));
    const onClose = renderSheet();
    expect(screen.getByText(/Only changes the Dec 18 paycheck/)).toBeInTheDocument();
    expect(amountField()).toHaveValue('400.00');
    await userEvent.clear(amountField());
    await userEvent.type(amountField(), '45000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('food', PERIOD, 45000);
    expect(onClose).toHaveBeenCalled();
  });

  it('starts from this paycheck’s own amount and can go back to the usual one', async () => {
    setLimits(limit(null, 40000), limit(PERIOD, 30000));
    renderSheet();
    expect(amountField()).toHaveValue('300.00');
    expect(screen.getByText('Usually $400.00')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Use usual amount' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('food', PERIOD, null);
  });

  it('saving the usual amount clears this paycheck’s own amount', async () => {
    setLimits(limit(null, 40000), limit(PERIOD, 30000));
    renderSheet();
    await userEvent.clear(amountField());
    await userEvent.type(amountField(), '40000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('food', PERIOD, null);
  });

  it('changes the whole month for a monthly allowance', async () => {
    const first = 'pay-2026-12-04';
    setLimits(limit(null, 60000), limit(first, 50000));
    render(
      <PeriodLimitSheet
        allowance={{
          id: 'food',
          name: 'Groceries',
          month: { label: 'December', firstPeriodId: first },
        }}
        periodId={PERIOD}
        periodLabel="Dec 18"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(/Only changes December/)).toBeInTheDocument();
    expect(screen.getByText('Usually $600.00 a month')).toBeInTheDocument();
    const field = screen.getByRole('textbox', { name: 'Groceries in December' });
    expect(field).toHaveValue('500.00');
    await userEvent.clear(field);
    await userEvent.type(field, '55000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('food', first, 55000);
  });

  it('skips the allowance for this paycheck only', async () => {
    setLimits(limit(null, 40000));
    const onClose = renderSheet();
    await userEvent.click(screen.getByRole('button', { name: 'Skip this paycheck' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('food', PERIOD, 0);
    expect(onClose).toHaveBeenCalled();
  });

  it('offers no skip when the allowance is already skipped, only the usual amount', () => {
    setLimits(limit(null, 40000), limit(PERIOD, 0));
    renderSheet();
    expect(screen.queryByRole('button', { name: 'Skip this paycheck' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use usual amount' })).toBeInTheDocument();
  });

  it('skips a monthly allowance for the whole month', async () => {
    const first = 'pay-2026-12-04';
    setLimits(limit(null, 60000));
    render(
      <PeriodLimitSheet
        allowance={{
          id: 'food',
          name: 'Groceries',
          month: { label: 'December', firstPeriodId: first },
        }}
        periodId={PERIOD}
        periodLabel="Dec 18"
        onClose={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Skip December' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('food', first, 0);
  });

  it('hides "Use usual amount" when this paycheck already uses it', () => {
    setLimits(limit(null, 40000));
    renderSheet();
    expect(screen.queryByRole('button', { name: 'Use usual amount' })).not.toBeInTheDocument();
  });
});

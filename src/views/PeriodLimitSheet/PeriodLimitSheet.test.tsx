import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Allowance, PayPeriod, SpendingLimit } from '../../data/schemas';
import type { FundingMovePreview } from '../../data/stores/allowanceFundingActions';
import { usePayPeriodsStore, useSpendingLimitsStore } from '../../data/stores/entityStores';
import { PeriodLimitSheet, type PeriodLimitSheetProps } from './PeriodLimitSheet';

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

const TODAY = '2026-12-20';
const renderSheet = () => {
  const onClose = vi.fn();
  render(
    <PeriodLimitSheet
      allowance={{ id: 'food', name: 'Groceries' }}
      periodId={PERIOD}
      periodLabel="Dec 18"
      today={TODAY}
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
        today={TODAY}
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

  it('still skips a split monthly allowance for the whole month, since it cannot move', async () => {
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
        today={TODAY}
        onClose={vi.fn()}
        loadFunding={() => Promise.resolve([])}
      />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Skip December' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('food', first, 0);
  });

  it('hides "Use usual amount" when this paycheck already uses it', () => {
    setLimits(limit(null, 40000));
    renderSheet();
    expect(screen.queryByRole('button', { name: 'Use usual amount' })).not.toBeInTheDocument();
  });
});

const period = (id: string, startDate: string, endDate: string): PayPeriod => ({
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
  id,
  startDate,
  endDate,
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open',
});
const window = (id: string, periodId: string, startDate: string) => ({
  id,
  allowanceId: 'gas',
  month: startDate.slice(0, 7),
  periodId,
  amountCents: 25000,
  startDate,
  lots: [],
});
type LoadFunding = NonNullable<PeriodLimitSheetProps['loadFunding']>;
const candidates = (
  windows: ReturnType<typeof window>[],
  issues: { allowanceId: string; message: string; changeIds: string[] }[] = [],
) =>
  (() =>
    Promise.resolve([
      { allowance: { id: 'gas', name: 'Gas' } as Allowance, windows, issues },
    ])) as unknown as LoadFunding;
const preview = (request: FundingMovePreview['request']): FundingMovePreview =>
  ({
    id: 'move-1',
    revision: 'r1',
    request,
    proposal: {
      entries: [
        { allowanceId: 'gas', sourcePeriodId: 'dec18', movableCents: 25000, protectedCents: 0 },
      ],
      placement: 'first',
    },
    impacts: [
      {
        periodId: 'dec18',
        date: '2026-12-18',
        allowancesBeforeCents: 25000,
        allowancesAfterCents: 0,
        carryoverChangeCents: 0,
        remainingChangeCents: 25000,
      },
      {
        periodId: 'jan01',
        date: '2027-01-01',
        allowancesBeforeCents: 0,
        allowancesAfterCents: 25000,
        carryoverChangeCents: 25000,
        remainingChangeCents: 0,
      },
    ],
    nextDates: {},
  }) as unknown as FundingMovePreview;

describe('PeriodLimitSheet moving monthly funding', () => {
  const reviewMove = vi.fn();
  const applyMove = vi.fn();
  beforeEach(() => {
    setLimits(limit(null, 25000));
    usePayPeriodsStore.setState({
      byId: {
        dec04: period('dec04', '2026-12-04', '2026-12-17'),
        dec18: period('dec18', '2026-12-18', '2026-12-31'),
        jan01: period('jan01', '2027-01-01', '2027-01-14'),
        jan15: period('jan15', '2027-01-15', '2027-01-28'),
      },
    });
    reviewMove
      .mockReset()
      .mockImplementation((request: FundingMovePreview['request']) =>
        Promise.resolve(preview(request)),
      );
    applyMove.mockReset().mockResolvedValue(undefined);
  });
  const renderMonthly = (periodId: string, loadFunding: LoadFunding) => {
    const onClose = vi.fn();
    render(
      <PeriodLimitSheet
        allowance={{
          id: 'gas',
          name: 'Gas',
          month: { label: 'Dec 18 – Jan 14', firstPeriodId: 'dec18' },
        }}
        periodId={periodId}
        periodLabel="Dec 18"
        today={TODAY}
        onClose={onClose}
        loadFunding={loadFunding}
        reviewMove={reviewMove}
        applyMove={applyMove}
      />,
    );
    return onClose;
  };

  it('offers moving alongside skipping, with an ended previous paycheck turned off', async () => {
    renderMonthly('dec18', candidates([window('w-dec', 'dec18', '2026-12-18')]));
    expect(await screen.findByRole('button', { name: 'Move to next paycheck' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move to previous paycheck' })).toBeDisabled();
    expect(screen.getByText(/The Dec 4 paycheck has already ended/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Skip Dec 18 – Jan 14' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('gas', 'dec18', 0);
  });

  it('reviews a move to the next paycheck, then saves it', async () => {
    const onClose = renderMonthly('dec18', candidates([window('w-dec', 'dec18', '2026-12-18')]));
    await userEvent.click(await screen.findByRole('button', { name: 'Move to next paycheck' }));
    expect(reviewMove).toHaveBeenCalledWith(
      {
        allowanceIds: ['gas'],
        destinationPeriodId: 'jan01',
        sourceWindowIds: { gas: 'w-dec' },
        scope: 'once',
      },
      { today: TODAY },
    );
    expect(
      await screen.findByText(/from the Dec 18 paycheck to the Jan 1 paycheck/),
    ).toBeInTheDocument();
    // Crossing into another month can only apply this one time.
    expect(
      screen.queryByRole('radiogroup', { name: 'Apply this move to' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Dec 18 paycheck: allowances \$250\.00 → \$0\.00 · \$250\.00 more left/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Move' }));
    expect(applyMove).toHaveBeenCalledWith(expect.objectContaining({ id: 'move-1' }), {
      today: TODAY,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('moves back to an open earlier paycheck and can apply to future months in the same month', async () => {
    renderMonthly('jan15', candidates([window('w-jan', 'jan01', '2027-01-01')]));
    await userEvent.click(await screen.findByRole('button', { name: 'Move to previous paycheck' }));
    expect(reviewMove).toHaveBeenLastCalledWith(
      expect.objectContaining({ destinationPeriodId: 'dec18', scope: 'once' }),
      { today: TODAY },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Move to next paycheck' }));
    await userEvent.click(await screen.findByRole('radio', { name: 'This and future months' }));
    expect(reviewMove).toHaveBeenLastCalledWith(
      expect.objectContaining({ destinationPeriodId: 'jan15', scope: 'future' }),
      { today: TODAY },
    );
  });

  it('shows why a move cannot be made and does not allow saving it', async () => {
    reviewMove.mockReset().mockRejectedValue(new Error('Gas has no unused funding left.'));
    renderMonthly('dec18', candidates([window('w-dec', 'dec18', '2026-12-18')]));
    await userEvent.click(await screen.findByRole('button', { name: 'Move to next paycheck' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Gas has no unused funding left.');
    expect(screen.getByRole('button', { name: 'Move' })).toBeDisabled();
  });

  it('turns both moves off when the funding paycheck has already ended', async () => {
    renderMonthly('dec04', candidates([window('w-dec', 'dec18', '2026-12-18')]));
    expect(await screen.findByRole('button', { name: 'Move to next paycheck' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move to previous paycheck' })).toBeDisabled();
    expect(
      screen.getByText(/paycheck that pays for Gas here has already ended/),
    ).toBeInTheDocument();
  });
});

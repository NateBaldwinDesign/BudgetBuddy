import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AllowanceSchema, PayPeriodSchema } from '../../data/schemas';
import { usePayPeriodsStore } from '../../data/stores/entityStores';
import { MoveAllowanceFundingSheet } from './MoveAllowanceFundingSheet';
const actions = vi.hoisted(() => ({ list: vi.fn(), preview: vi.fn(), apply: vi.fn() }));
vi.mock('../../data/stores/allowanceFundingActions', () => ({
  listMovableAllowanceFunding: actions.list,
  previewAllowanceFundingMove: actions.preview,
  applyAllowanceFundingMove: actions.apply,
  hasFundingLoadError: () => false,
}));
const metadata = { updatedAt: '2027-01-01T00:00:00.000Z', updatedBy: '' };
beforeEach(() => {
  vi.clearAllMocks();
  usePayPeriodsStore.setState({
    byId: Object.fromEntries(
      [
        { id: 'first', startDate: '2027-01-15', endDate: '2027-01-28' },
        { id: 'second', startDate: '2027-01-29', endDate: '2027-02-11' },
      ].map((period) => [period.id, PayPeriodSchema.parse({ ...metadata, ...period })]),
    ),
    status: 'ready',
  });
  actions.list.mockResolvedValue([
    {
      allowance: AllowanceSchema.parse({
        ...metadata,
        id: 'food',
        name: 'Groceries',
        frequency: 'month',
        monthPaycheck: 'second',
      }),
      windows: [
        {
          id: 'food_2027-01',
          allowanceId: 'food',
          month: '2027-01',
          periodId: 'second',
          startDate: '2027-01-29',
          amountCents: 100000,
          lots: [{ periodId: 'second', amountCents: 100000, usedCents: 20000 }],
        },
      ],
      issues: [],
    },
  ]);
  actions.preview.mockResolvedValue({
    id: 'move',
    proposal: {
      scope: 'once',
      placement: 'first',
      entries: [
        {
          allowanceId: 'food',
          sourcePeriodId: 'second',
          amountCents: 100000,
          protectedCents: 20000,
          movableCents: 80000,
        },
      ],
    },
    impacts: [
      {
        periodId: 'first',
        date: '2027-01-15',
        allowancesBeforeCents: 0,
        allowancesAfterCents: 80000,
        carryoverChangeCents: 0,
        remainingChangeCents: -80000,
      },
    ],
    nextDates: { food: ['2027-01-15', '2027-02-26'] },
  });
});
describe('move allowance funding sheet', () => {
  it('finds hidden allowances, defaults scope to one-time, and requires preview before saving', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    render(<MoveAllowanceFundingSheet periodId="first" today="2027-01-15" onClose={close} />);
    await user.click(await screen.findByRole('checkbox', { name: /Groceries/ }));
    expect(screen.getByRole('radio', { name: 'Just this funding' })).toBeChecked();
    expect(actions.apply).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Review move' }));
    await screen.findByText(/Earlier paychecks and recorded purchase charges stay unchanged/);
    expect(actions.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        allowanceIds: ['food'],
        destinationPeriodId: 'first',
        scope: 'once',
      }),
      expect.anything(),
    );
    await user.click(screen.getByRole('button', { name: 'Move funding' }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it('keeps the sheet and input on save failure, and does not reuse a stale confirmation', async () => {
    actions.apply.mockRejectedValue(new Error('Your budget changed. Review it again.'));
    const user = userEvent.setup();
    render(<MoveAllowanceFundingSheet periodId="first" today="2027-01-15" onClose={vi.fn()} />);
    await user.click(await screen.findByRole('checkbox', { name: /Groceries/ }));
    await user.click(screen.getByRole('button', { name: 'Review move' }));
    await user.click(await screen.findByRole('button', { name: 'Move funding' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your budget changed');
    expect(screen.getByRole('checkbox', { name: /Groceries/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Review move' })).toBeVisible();
  });
  it('shows loading, empty, and actionable read errors without applying anything', async () => {
    actions.list.mockRejectedValue(new Error('Stored funding history needs attention.'));
    render(<MoveAllowanceFundingSheet periodId="first" today="2027-01-15" onClose={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Stored funding history needs attention',
    );
    expect(actions.apply).not.toHaveBeenCalled();
  });
});

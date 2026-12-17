import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import type { EntityInput, PayPeriod } from '../../data/schemas';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSettingsStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { summarizePeriod } from '../../functions/summarizePeriod';
import { AllowancesTab } from './AllowancesTab';

vi.mock('../../data/stores/usePeriodTotals', () => ({
  usePeriodTotals: () => {
    const confirmed = useSettingsStore((state) => state.byId.budgetStartDate?.value);
    return summarizePeriod({
      income: [],
      occurrences: [],
      allowancesCents: 0,
      overagesCents: 0,
      nonBudgetSpendingCents: 0,
      accountingIssues: confirmed
        ? []
        : ['Monthly reserve history needs a tracking start confirmation.'],
    });
  },
}));

const metadata = {
  updatedAt: '2026-10-01T00:00:00Z',
  updatedBy: 'test@example.com',
  deleted: false,
};
const period = (id: string, startDate: string, endDate: string, deleted = false): PayPeriod => ({
  ...metadata,
  id,
  startDate,
  endDate,
  deleted,
  status: 'open',
  carryoverCents: null,
  balanceCorrectionCents: null,
  leftoverChoice: null,
  leftoverAmountCents: null,
});
const save = vi.fn(async (input: EntityInput<'settings'>) => {
  const row = { ...metadata, ...input };
  useSettingsStore.setState((state) => ({ byId: { ...state.byId, [row.id]: row } }));
  return row;
});
function renderTab() {
  const location = memoryLocation({ path: '/paycheck/allowances' });
  render(
    <Router hook={location.hook}>
      <AllowancesTab periodId="current" periodLabel="Oct 15" today="2026-10-20" />
    </Router>,
  );
}

describe('confirming the shared budget start', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({ byId: {}, status: 'ready', save });
    usePayPeriodsStore.setState({
      byId: {
        previous: period('previous', '2026-10-01', '2026-10-14'),
        current: period('current', '2026-10-15', '2026-10-28'),
        future: period('future', '2026-10-29', '2026-11-11'),
        deleted: period('deleted', '2026-10-19', '2026-10-20', true),
      },
    });
    useAllowancesStore.setState({
      byId: {
        food: {
          ...metadata,
          id: 'food',
          name: 'Groceries',
          categoryId: null,
          flexible: false,
          frequency: 'month',
          monthPaycheck: 'second',
          kind: 'regular',
          startDate: null,
          endDate: null,
          otherMoneyCents: 0,
          splitMode: 'dollars',
          archived: false,
        },
      },
    });
    useSpendingLimitsStore.setState({
      byId: {
        imported: {
          ...metadata,
          id: 'imported',
          allowanceId: 'food',
          periodId: 'previous',
          amountCents: 10000,
        },
      },
    });
    usePurchasesStore.setState({ byId: {} });
    useMiniBudgetFundingStore.setState({ byId: {} });
  });

  it('saves only the explicitly confirmed start and clears the totals warning', async () => {
    const originalLimits = useSpendingLimitsStore.getState().byId;
    renderTab();
    expect(save).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm budget start' }));
    const sheet = screen.getByRole('dialog', { name: 'Confirm budget start' });
    expect(within(sheet).getByRole('button', { name: /First paycheck tracked/ })).toHaveTextContent(
      'Oct 15 paycheck',
    );
    expect(within(sheet).getByText(/Earlier imported records stay unchanged/)).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirm budget start' }));
    expect(save).toHaveBeenCalledWith({ id: 'budgetStartDate', value: '2026-10-15' });
    expect(useSettingsStore.getState().byId.budgetStartDate?.value).toBe('2026-10-15');
    expect(useSettingsStore.getState().byId.anchorPayday).toBeUndefined();
    expect(useSpendingLimitsStore.getState().byId).toBe(originalLimits);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm budget start' })).not.toBeInTheDocument();
  });

  it('offers only stored, nondeleted past/current paychecks, newest first, without changing the anchor', async () => {
    useSettingsStore.setState({
      byId: { anchorPayday: { ...metadata, id: 'anchorPayday', value: '2026-09-17' } },
    });
    renderTab();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm budget start' }));
    const sheet = screen.getByRole('dialog', { name: 'Confirm budget start' });
    await userEvent.click(within(sheet).getByRole('button', { name: /First paycheck tracked/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Oct 15 paycheck',
      'Oct 1 paycheck',
    ]);
    await userEvent.click(screen.getByRole('option', { name: 'Oct 1 paycheck' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirm budget start' }));
    expect(save).toHaveBeenCalledWith({ id: 'budgetStartDate', value: '2026-10-01' });
    expect(useSettingsStore.getState().byId.anchorPayday?.value).toBe('2026-09-17');
  });

  it('keeps a failed save open with an inline retry message', async () => {
    save.mockRejectedValueOnce(new Error('Could not save the budget start. Try again.'));
    renderTab();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm budget start' }));
    const sheet = screen.getByRole('dialog', { name: 'Confirm budget start' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirm budget start' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'Could not save the budget start. Try again.',
    );
    expect(screen.getByRole('dialog', { name: 'Confirm budget start' })).toBeInTheDocument();
    expect(useSettingsStore.getState().byId.budgetStartDate).toBeUndefined();
  });

  it('shows pending saving and disables repeated confirmation until it finishes', async () => {
    let finish: (() => void) | undefined;
    save.mockImplementationOnce(
      (input) =>
        new Promise((resolve) => {
          finish = () => {
            const row = { ...metadata, ...input };
            useSettingsStore.setState({ byId: { [row.id]: row } });
            resolve(row);
          };
        }),
    );
    renderTab();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm budget start' }));
    const sheet = screen.getByRole('dialog', { name: 'Confirm budget start' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirm budget start' }));
    expect(within(sheet).getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(within(sheet).getByRole('button', { name: /First paycheck tracked/ })).toBeDisabled();
    await act(async () => finish?.());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('validates a paycheck removed while the confirmation was open', async () => {
    renderTab();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm budget start' }));
    const sheet = screen.getByRole('dialog', { name: 'Confirm budget start' });
    act(() =>
      usePayPeriodsStore.setState((state) => ({
        byId: {
          ...state.byId,
          current: period('current', '2026-10-15', '2026-10-28', true),
        },
      })),
    );
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirm budget start' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent(
      'Choose an available past or current paycheck.',
    );
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Confirm budget start' })).toBeInTheDocument();
  });
});

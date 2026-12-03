import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpendingLimit } from '../../data/schemas';
import { useCategoriesStore, useSpendingLimitsStore } from '../../data/stores/entityStores';
import { LimitsSheet } from './LimitsSheet';

const actions = vi.hoisted(() => ({
  savePurchase: vi.fn(),
  removePurchase: vi.fn(),
  saveSpendingLimit: vi.fn(),
}));
vi.mock('../../data/stores/spendingActions', () => actions);

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const limit = (
  categoryId: string,
  periodId: string | null,
  amountCents: number,
): SpendingLimit => ({
  ...meta,
  id: `limit_${categoryId}_${periodId ?? 'all'}`,
  categoryId,
  periodId,
  amountCents,
});

const renderSheet = () => {
  const onClose = vi.fn();
  render(<LimitsSheet isOpen periodId="pay-2026-12-18" onClose={onClose} />);
  return onClose;
};

describe('LimitsSheet', () => {
  beforeEach(() => {
    actions.saveSpendingLimit.mockReset().mockResolvedValue(undefined);
    useCategoriesStore.setState({
      byId: {
        food: { ...meta, id: 'food', name: 'Groceries', archived: false },
        gas: { ...meta, id: 'gas', name: 'Gas', archived: false },
      },
    });
    const limits = [limit('food', null, 40000), limit('food', 'pay-2026-12-18', 50000)];
    useSpendingLimitsStore.setState({ byId: Object.fromEntries(limits.map((l) => [l.id, l])) });
  });

  it('changes the usual limit for every paycheck, saving only what changed', async () => {
    const onClose = renderSheet();
    expect(screen.getByLabelText('Groceries')).toHaveValue('400.00');
    await userEvent.type(screen.getByLabelText('Gas'), '150');
    await userEvent.click(screen.getByRole('button', { name: 'Save limits' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledTimes(1);
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('gas', null, 15000);
    expect(onClose).toHaveBeenCalled();
  });

  it('sets a limit for this paycheck only', async () => {
    renderSheet();
    await userEvent.click(screen.getByRole('radio', { name: 'This paycheck only' }));
    expect(screen.getByLabelText('Groceries')).toHaveValue('500.00');
    expect(screen.getByText('Usually $400.00')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Groceries'));
    await userEvent.click(screen.getByRole('button', { name: 'Save limits' }));
    expect(actions.saveSpendingLimit).toHaveBeenCalledWith('food', 'pay-2026-12-18', null);
  });
});

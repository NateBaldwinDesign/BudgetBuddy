import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SavingsGoalSchema } from '../../data/schemas';
import { useSavingsGoalsStore, useSavingsPlansStore } from '../../data/stores/entityStores';
import { SavingsSheet } from './SavingsSheet';

const actions = vi.hoisted(() => ({ saveSavingsPlan: vi.fn(), removeSavingsPlan: vi.fn() }));
vi.mock('../../data/stores/savingsActions', () => actions);
beforeEach(() => {
  vi.clearAllMocks();
  actions.saveSavingsPlan.mockResolvedValue(null);
  useSavingsPlansStore.setState({ byId: {} });
  useSavingsGoalsStore.setState({
    status: 'ready',
    byId: {
      trip: SavingsGoalSchema.parse({
        id: 'trip',
        name: 'Trip',
        balanceCents: 0,
        updatedAt: '2026-12-01T00:00:00Z',
        updatedBy: '',
        deleted: false,
      }),
    },
  });
});
describe('SavingsSheet', () => {
  it('opening a planned contribution never marks it transferred', async () => {
    render(
      <SavingsSheet
        goalId="trip"
        periodId="p"
        amountCents={5000}
        today="2026-12-20"
        onClose={vi.fn()}
      />,
    );
    expect(actions.saveSavingsPlan).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: /Planned/ })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Transferred' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(actions.saveSavingsPlan).toHaveBeenCalledWith(
      expect.objectContaining({ isTransferred: true, periodId: 'p' }),
    );
  });
  it('keeps failed saves visible for retry', async () => {
    actions.saveSavingsPlan.mockRejectedValue(new Error('Storage full'));
    render(
      <SavingsSheet
        goalId="trip"
        periodId="p"
        amountCents={5000}
        today="2026-12-20"
        onClose={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage full');
    expect(screen.getByRole('button', { name: 'Save transfer' })).toBeEnabled();
  });
});

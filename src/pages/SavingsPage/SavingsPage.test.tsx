import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSavingsGoalsStore } from '../../data/stores/entityStores';
import { SavingsPage } from './SavingsPage';

const actions = vi.hoisted(() => ({
  saveSavingsGoal: vi.fn(() => Promise.resolve('new')),
  removeSavingsGoal: vi.fn(() => Promise.resolve()),
  addSavingsActivity: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../data/stores/savingsActions', () => actions);

const goal = {
  id: 'trip',
  name: 'Beach trip',
  balanceCents: 30000,
  targetCents: 120000,
  targetDate: '2027-06-01',
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};

describe('SavingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSavingsGoalsStore.setState({ byId: {}, status: 'ready' });
  });

  it('invites us to add the first goal', () => {
    render(<SavingsPage />);
    expect(screen.getByText('No savings goals yet')).toBeInTheDocument();
  });

  it('adds a goal', async () => {
    const user = userEvent.setup();
    render(<SavingsPage />);
    await user.click(screen.getAllByRole('button', { name: 'Add a goal' })[0] as HTMLElement);
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Rainy day');
    await user.type(screen.getByRole('textbox', { name: /Saved so far/ }), '5000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveSavingsGoal).toHaveBeenCalledWith({
      name: 'Rainy day',
      balanceCents: 5000,
      targetCents: null,
      targetDate: null,
    });
  });

  it('takes money out of a goal', async () => {
    useSavingsGoalsStore.setState({ byId: { trip: goal } });
    const user = userEvent.setup();
    render(<SavingsPage />);
    await user.click(screen.getByRole('button', { name: 'Add or take out money for Beach trip' }));
    await user.click(screen.getByRole('radio', { name: 'Take out' }));
    await user.type(screen.getByRole('textbox', { name: /Amount/ }), '2000');
    await user.type(screen.getByRole('textbox', { name: /Note/ }), 'Snacks');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.addSavingsActivity).toHaveBeenCalledWith(
      expect.objectContaining({ goalId: 'trip', amountCents: -2000, note: 'Snacks' }),
    );
  });

  it('edits and deletes a goal', async () => {
    useSavingsGoalsStore.setState({ byId: { trip: goal } });
    const user = userEvent.setup();
    render(<SavingsPage />);
    await user.click(screen.getByRole('button', { name: 'Edit Beach trip' }));
    expect(screen.queryByRole('textbox', { name: /Saved so far/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete goal' }));
    expect(actions.removeSavingsGoal).toHaveBeenCalledWith('trip');
  });
});

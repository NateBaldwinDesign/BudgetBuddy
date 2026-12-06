import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMoneyLocationsStore } from '../../data/stores/entityStores';
import { MoneyLocationsPage } from './MoneyLocationsPage';

const actions = vi.hoisted(() => ({
  saveMoneyLocation: vi.fn(() => Promise.resolve('new')),
  removeMoneyLocation: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../data/stores/savingsActions', () => actions);

const location = {
  id: 'checking',
  nickname: 'Joint checking',
  balanceCents: 154000,
  periodId: null,
  countsTowardBudget: true,
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};

describe('MoneyLocationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useMoneyLocationsStore.setState({ byId: { checking: location }, status: 'ready' });
  });

  it('lists places with a total and reminds us not to add account numbers', () => {
    render(<MoneyLocationsPage />);
    expect(screen.getByText('Joint checking')).toBeInTheDocument();
    expect(screen.getByText('Total: $1,540.00')).toBeInTheDocument();
    expect(screen.getByText(/never account numbers/)).toBeInTheDocument();
  });

  it('adds a place', async () => {
    const user = userEvent.setup();
    render(<MoneyLocationsPage />);
    await user.click(screen.getByRole('button', { name: 'Add a place' }));
    await user.type(screen.getByRole('textbox', { name: /Nickname/ }), 'Cash jar');
    await user.type(screen.getByRole('textbox', { name: /Balance/ }), '40');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveMoneyLocation).toHaveBeenCalledWith({
      nickname: 'Cash jar',
      balanceCents: 4000,
      countsTowardBudget: true,
    });
  });

  it('updates and removes a place', async () => {
    const user = userEvent.setup();
    render(<MoneyLocationsPage />);
    await user.click(screen.getByRole('button', { name: /Joint checking/ }));
    const balance = screen.getByRole('textbox', { name: /Balance/ });
    await user.clear(balance);
    await user.type(balance, '1200');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveMoneyLocation).toHaveBeenCalledWith({
      id: 'checking',
      nickname: 'Joint checking',
      balanceCents: 120000,
      countsTowardBudget: true,
    });
    await user.click(screen.getByRole('button', { name: /Joint checking/ }));
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    expect(actions.removeMoneyLocation).toHaveBeenCalledWith('checking');
  });

  it('leaves a place out of the bank check', async () => {
    const user = userEvent.setup();
    render(<MoneyLocationsPage />);
    await user.click(screen.getByRole('button', { name: /Joint checking/ }));
    await user.click(screen.getByRole('switch', { name: 'Count in the bank check' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveMoneyLocation).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'checking', countsTowardBudget: false }),
    );
  });

  it('notes places left out of the bank check', () => {
    useMoneyLocationsStore.setState({
      byId: { checking: { ...location, countsTowardBudget: false } },
    });
    render(<MoneyLocationsPage />);
    expect(screen.getByText('Not in the bank check')).toBeInTheDocument();
  });
});

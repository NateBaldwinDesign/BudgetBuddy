import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SavingsGoalCard } from './SavingsGoalCard';

const renderInList = (ui: React.ReactElement) => render(<ul>{ui}</ul>);

describe('SavingsGoalCard', () => {
  it('shows progress toward a target and its date', () => {
    renderInList(
      <SavingsGoalCard
        name="Beach trip"
        balanceCents={30000}
        targetCents={120000}
        targetDate="2027-06-01"
      />,
    );
    expect(screen.getByText('$300.00 saved')).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Beach trip' })).toHaveAttribute(
      'aria-valuenow',
      '30000',
    );
    expect(screen.getByText(/\$900\.00 to go · by Jun 2027/)).toBeInTheDocument();
  });

  it('skips the bar when there is no target', () => {
    renderInList(
      <SavingsGoalCard name="Rainy day" balanceCents={5000} targetCents={null} targetDate={null} />,
    );
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
    expect(screen.getByText('No target')).toBeInTheDocument();
  });

  it('celebrates a reached goal', () => {
    renderInList(
      <SavingsGoalCard name="Tires" balanceCents={60000} targetCents={50000} targetDate={null} />,
    );
    expect(screen.getByText('Goal reached')).toBeInTheDocument();
  });

  it('offers to move money and to edit', async () => {
    const onMoveMoney = vi.fn();
    const onEdit = vi.fn();
    renderInList(
      <SavingsGoalCard
        name="Tires"
        balanceCents={0}
        targetCents={null}
        targetDate={null}
        onMoveMoney={onMoveMoney}
        onEdit={onEdit}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add or take out money for Tires' }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit Tires' }));
    expect(onMoveMoney).toHaveBeenCalled();
    expect(onEdit).toHaveBeenCalled();
  });
});

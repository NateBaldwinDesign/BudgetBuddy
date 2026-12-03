import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConflictCard } from './ConflictCard';

const props = {
  itemName: 'Netflix',
  fieldLabel: 'Amount',
  ourValue: '$15.49',
  theirValue: '$17.99',
  theirName: 'Sarah',
};

describe('ConflictCard', () => {
  it('shows both versions side by side', () => {
    render(<ConflictCard {...props} onKeepMine={vi.fn()} onKeepTheirs={vi.fn()} />);
    expect(screen.getByRole('article', { name: 'Netflix: Amount' })).toBeInTheDocument();
    expect(screen.getByText('$15.49')).toBeInTheDocument();
    expect(screen.getByText('$17.99')).toBeInTheDocument();
    expect(screen.getByText(/Sarah’s change/)).toBeInTheDocument();
  });

  it('reports which version to keep', async () => {
    const onKeepMine = vi.fn();
    const onKeepTheirs = vi.fn();
    render(<ConflictCard {...props} onKeepMine={onKeepMine} onKeepTheirs={onKeepTheirs} />);
    await userEvent.click(screen.getByRole('button', { name: 'Keep mine' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep theirs' }));
    expect(onKeepMine).toHaveBeenCalledOnce();
    expect(onKeepTheirs).toHaveBeenCalledOnce();
  });

  it('disables both buttons while saving the choice', () => {
    render(<ConflictCard {...props} isBusy onKeepMine={vi.fn()} onKeepTheirs={vi.fn()} />);
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });
});

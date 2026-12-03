import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FilterChips } from './FilterChips';

const options = [
  { id: 'all', label: 'All', count: 3 },
  { id: 'paid', label: 'Paid', count: 1 },
] as const;

describe('FilterChips', () => {
  it('shows each chip with its count and marks the chosen one', () => {
    render(<FilterChips label="Show bills" options={options} value="all" onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'All 3' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Paid 1' })).not.toBeChecked();
  });

  it('reports the chip that was tapped', async () => {
    const onChange = vi.fn();
    render(<FilterChips label="Show bills" options={options} value="all" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Paid 1' }));
    expect(onChange).toHaveBeenCalledWith('paid');
  });
});

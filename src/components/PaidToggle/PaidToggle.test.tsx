import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PaidToggle } from './PaidToggle';

describe('PaidToggle', () => {
  it('is a checkbox named after the bill', () => {
    render(<PaidToggle name="Verizon" isPaid={false} onChange={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'Mark Verizon paid' })).not.toBeChecked();
  });

  it('shows paid bills as checked and reports taps', async () => {
    const onChange = vi.fn();
    render(<PaidToggle name="Verizon" isPaid onChange={onChange} />);
    const toggle = screen.getByRole('checkbox', { name: 'Mark Verizon paid' });
    expect(toggle).toBeChecked();
    await userEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('can use another action word, like "saved"', () => {
    render(<PaidToggle name="Beach trip" action="saved" isPaid={false} onChange={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'Mark Beach trip saved' })).toBeInTheDocument();
  });
});

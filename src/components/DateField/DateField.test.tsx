import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DateField } from './DateField';

describe('DateField', () => {
  it('is a labeled date input that reports YYYY-MM-DD', () => {
    const onChange = vi.fn();
    render(<DateField label="Next payday" value="" onChange={onChange} />);
    const input = screen.getByLabelText('Next payday');
    expect(input).toHaveAttribute('type', 'date');
    fireEvent.change(input, { target: { value: '2026-12-04' } });
    expect(onChange).toHaveBeenCalledWith('2026-12-04');
  });

  it('can be reached with the keyboard', async () => {
    render(<DateField label="Next payday" value="2026-12-04" onChange={vi.fn()} />);
    await userEvent.tab();
    expect(screen.getByLabelText('Next payday')).toHaveFocus();
  });
});

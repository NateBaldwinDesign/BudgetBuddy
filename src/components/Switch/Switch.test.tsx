import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  it('is a labeled switch that reports changes', async () => {
    const onChange = vi.fn();
    render(<Switch label="Auto-pay" isSelected={false} onChange={onChange} />);
    const toggle = screen.getByRole('switch', { name: 'Auto-pay' });
    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

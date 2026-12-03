import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('is a labeled checkbox that reports changes', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Internet" isSelected onChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Internet' });
    expect(box).toBeChecked();
    await userEvent.click(box);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('shows extra details under the label', () => {
    render(
      <Checkbox
        label="Internet"
        description="Monthly on the 23rd"
        isSelected={false}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('checkbox', { name: /Internet/ })).toBeInTheDocument();
    expect(screen.getByText('Monthly on the 23rd')).toBeInTheDocument();
  });
});

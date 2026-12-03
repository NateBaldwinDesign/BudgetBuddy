import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TextField } from './TextField';

describe('TextField', () => {
  it('is labeled and reports typing', async () => {
    const onChange = vi.fn();
    render(<TextField label="Name" description="As it shows on the bill" onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toHaveAccessibleDescription('As it shows on the bill');
    await userEvent.type(input, 'Gas');
    expect(onChange).toHaveBeenLastCalledWith('Gas');
  });

  it('shows an error and marks the field invalid', () => {
    render(<TextField label="Name" errorMessage="Please add a name" />);
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Please add a name')).toBeInTheDocument();
  });

  it('accepts several lines when multiline', async () => {
    const onChange = vi.fn();
    render(<TextField label="Paydays" isMultiline onChange={onChange} />);
    const box = screen.getByLabelText('Paydays');
    expect(box.tagName).toBe('TEXTAREA');
    await userEvent.type(box, '12/4{enter}12/18');
    expect(onChange).toHaveBeenLastCalledWith('12/4\n12/18');
  });
});

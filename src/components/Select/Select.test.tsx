import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Select } from './Select';

const OPTIONS = [
  { value: '1', label: '1 paycheck early' },
  { value: '2', label: '2 paychecks early' },
] as const;

describe('Select', () => {
  it('shows the chosen option and reports a new choice', async () => {
    const onChange = vi.fn();
    render(<Select label="Pay early by up to" options={OPTIONS} value="2" onChange={onChange} />);
    const button = screen.getByRole('button', { name: /Pay early by up to/ });
    expect(button).toHaveTextContent('2 paychecks early');
    await userEvent.click(button);
    await userEvent.click(screen.getByRole('option', { name: '1 paycheck early' }));
    expect(onChange).toHaveBeenCalledWith('1');
  });

  it('shows the placeholder and error', () => {
    render(
      <Select
        label="Category"
        options={OPTIONS}
        value={null}
        onChange={vi.fn()}
        errorMessage="Please choose one"
      />,
    );
    expect(screen.getByRole('button', { name: /Category/ })).toHaveTextContent('Choose…');
    expect(screen.getByText('Please choose one')).toBeInTheDocument();
  });
});

import { render, screen, within } from '@testing-library/react';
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

  it('groups options under named headings without adding the heading to the selected value', async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Line item"
        options={[
          {
            id: 'christmas',
            label: 'Christmas shopping',
            options: [{ value: 'christmas-gift', label: 'Miralee budget - For Azalea' }],
          },
          {
            id: 'birthday',
            label: 'Birthday',
            options: [{ value: 'birthday-gift', label: 'Miralee budget - For Azalea' }],
          },
          { value: 'unassigned', label: 'Unassigned' },
        ]}
        value="christmas-gift"
        onChange={onChange}
      />,
    );
    const button = screen.getByRole('button', { name: /Line item/ });
    expect(button).toHaveTextContent('Miralee budget - For Azalea');
    expect(button).not.toHaveTextContent('Christmas shopping');
    await userEvent.click(button);
    expect(screen.getByRole('group', { name: 'Christmas shopping' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Unassigned' })).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Birthday' })).getByRole('option', {
        name: 'Miralee budget - For Azalea',
      }),
    );
    expect(onChange).toHaveBeenCalledWith('birthday-gift');
  });

  it('navigates grouped options by keyboard', async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Line item"
        options={[
          { id: 'first', label: 'First budget', options: [{ value: 'a', label: 'First line' }] },
          { id: 'second', label: 'Second budget', options: [{ value: 'b', label: 'Next line' }] },
        ]}
        value="a"
        onChange={onChange}
      />,
    );
    await userEvent.tab();
    await userEvent.keyboard('{Enter}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IncomeForm } from './IncomeForm';

describe('IncomeForm', () => {
  it('saves a recurring paycheck', async () => {
    const onSubmit = vi.fn();
    render(<IncomeForm mode="recurring" today="2026-12-04" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Name'), 'Nate paycheck');
    await userEvent.type(screen.getByLabelText('Usual amount'), '320000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Nate paycheck',
        source: 'paycheck',
        amountCents: 320000,
        schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
      }),
    );
  });

  it('asks for a name and amount before saving', async () => {
    const onSubmit = vi.fn();
    render(<IncomeForm mode="oneOff" today="2026-12-04" onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Give this income a name')).toBeInTheDocument();
    expect(screen.getByText('Enter an amount')).toBeInTheDocument();
  });

  it('shows a date instead of a schedule for one-off income', () => {
    render(<IncomeForm mode="oneOff" today="2026-12-04" onSubmit={vi.fn()} />);
    expect(screen.getByLabelText('Date received')).toHaveValue('2026-12-04');
    expect(screen.queryByText('How often')).not.toBeInTheDocument();
  });

  it('offers delete only when editing', async () => {
    const onDelete = vi.fn();
    render(
      <IncomeForm mode="recurring" today="2026-12-04" onSubmit={vi.fn()} onDelete={onDelete} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalled();
  });
});

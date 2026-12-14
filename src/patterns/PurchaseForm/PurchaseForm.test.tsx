import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseForm } from './PurchaseForm';

const allowances = [
  { id: 'food', name: 'Groceries' },
  { id: 'gas', name: 'Gas' },
];

describe('PurchaseForm', () => {
  it('logs a purchase dated today by default', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm allowances={allowances} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Amount'), '42.50');
    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    await userEvent.type(screen.getByLabelText('Note (optional)'), ' Costco ');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith({
      amountCents: 4250,
      allowanceId: 'gas',
      date: '2026-12-20',
      merchant: '',
      note: 'Costco',
    });
  });

  it('suggests merchants used before after 3 letters, and takes new ones', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        merchants={['Maverik', 'Costco']}
        today="2026-12-20"
        onSubmit={onSubmit}
      />,
    );
    await userEvent.type(screen.getByLabelText('Amount'), '30');
    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    const merchant = screen.getByRole('combobox', { name: 'Where (optional)' });
    await userEvent.type(merchant, 'Ma');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    await userEvent.type(merchant, 'v');
    await userEvent.click(screen.getByRole('option', { name: 'Maverik' }));
    expect(merchant).toHaveValue('Maverik');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ merchant: 'Maverik' }));

    await userEvent.clear(merchant);
    await userEvent.type(merchant, ' Sinclair ');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ merchant: 'Sinclair' }));
  });

  it('asks for an amount and allowance before saving', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm allowances={allowances} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter an amount')).toBeInTheDocument();
    expect(screen.getByText('Pick an allowance')).toBeInTheDocument();
  });

  it('fills in a purchase being edited and offers delete', async () => {
    const onDelete = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        today="2026-12-20"
        initialValues={{
          amountCents: 900,
          allowanceId: 'food',
          date: '2026-12-19',
          merchant: 'Smith’s',
          note: 'Milk',
        }}
        onSubmit={vi.fn()}
        onDelete={onDelete}
      />,
    );
    expect(screen.getByLabelText('Amount')).toHaveValue('9.00');
    expect(screen.getByRole('combobox', { name: 'Where (optional)' })).toHaveValue('Smith’s');
    expect(screen.getByRole('radio', { name: 'Groceries' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalled();
  });

  it('shows a problem from saving', () => {
    render(
      <PurchaseForm
        allowances={allowances}
        today="2026-12-20"
        errorMessage="Pick a date inside one of your pay periods."
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a date inside');
  });

  it('logs a purchase with no allowance as unassigned', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm allowances={allowances} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Amount'), '12');
    await userEvent.click(screen.getByRole('radio', { name: 'Unassigned' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ allowanceId: null }));
  });

  it('can assign an unassigned purchase to an allowance later', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        today="2026-12-20"
        initialValues={{
          amountCents: 900,
          allowanceId: null,
          date: '2026-12-19',
          merchant: '',
          note: '',
        }}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Unassigned' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ allowanceId: 'gas' }));
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseForm } from './PurchaseForm';

const categories = [
  { id: 'food', name: 'Groceries' },
  { id: 'gas', name: 'Gas' },
];

describe('PurchaseForm', () => {
  it('logs a purchase dated today by default', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm categories={categories} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Amount'), '42.50');
    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    await userEvent.type(screen.getByLabelText('Note (optional)'), ' Costco ');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith({
      amountCents: 4250,
      categoryId: 'gas',
      date: '2026-12-20',
      note: 'Costco',
    });
  });

  it('asks for an amount and category before saving', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm categories={categories} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter an amount')).toBeInTheDocument();
    expect(screen.getByText('Pick a category')).toBeInTheDocument();
  });

  it('fills in a purchase being edited and offers delete', async () => {
    const onDelete = vi.fn();
    render(
      <PurchaseForm
        categories={categories}
        today="2026-12-20"
        initialValues={{ amountCents: 900, categoryId: 'food', date: '2026-12-19', note: 'Milk' }}
        onSubmit={vi.fn()}
        onDelete={onDelete}
      />,
    );
    expect(screen.getByLabelText('Amount')).toHaveValue('9.00');
    expect(screen.getByRole('radio', { name: 'Groceries' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalled();
  });

  it('shows a problem from saving', () => {
    render(
      <PurchaseForm
        categories={categories}
        today="2026-12-20"
        errorMessage="Pick a date inside one of your pay periods."
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a date inside');
  });
});

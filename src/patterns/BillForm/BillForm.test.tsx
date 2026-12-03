import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BillForm } from './BillForm';

const categories = [
  { id: 'cat-internet', name: 'Internet' },
  { id: 'cat-tradition', name: 'Tradition' },
];

const renderForm = (props: Partial<Parameters<typeof BillForm>[0]> = {}) =>
  render(<BillForm categories={categories} today="2026-12-04" onSubmit={vi.fn()} {...props} />);

describe('BillForm', () => {
  it('saves a monthly bill', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });
    await userEvent.type(screen.getByLabelText('Name'), 'Internet');
    await userEvent.type(screen.getByLabelText('Amount'), '75');
    await userEvent.click(screen.getByRole('switch', { name: 'Auto-pay' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith({
      type: 'bill',
      name: 'Internet',
      amountCents: 7500,
      amountKind: 'fixed',
      categoryId: 'cat-internet',
      schedule: { kind: 'monthlyOnDay', day: 4 },
      autoPay: true,
      graceDays: 0,
      notes: '',
    });
  });

  it('marks the amount as estimated when it changes each time', async () => {
    const onSubmit = vi.fn();
    renderForm({
      onSubmit,
      initialValues: { name: 'Electric', amountCents: 14000 },
    });
    await userEvent.click(screen.getByRole('switch', { name: /amount changes/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ amountKind: 'estimated' }));
  });

  it('shows the latest safe pay date as an example', () => {
    renderForm({ initialValues: { graceDays: 5, schedule: { kind: 'monthlyOnDay', day: 10 } } });
    expect(screen.getByText('Due Dec 10 → pay by Dec 15')).toBeInTheDocument();
  });

  it('makes a planned expense one-time by default', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit, initialValues: { name: 'New tires', amountCents: 60000 } });
    await userEvent.click(screen.getByRole('radio', { name: 'Planned expense' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'plannedExpense',
        schedule: { kind: 'once', date: '2026-12-04' },
      }),
    );
  });

  it('asks for a name and amount before saving', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Give this bill a name')).toBeInTheDocument();
    expect(screen.getByText('Enter an amount')).toBeInTheDocument();
  });
});

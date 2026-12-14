import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BillForm, type BillFormProps } from './BillForm';

const categories = [
  { id: 'cat-internet', name: 'Internet' },
  { id: 'cat-tradition', name: 'Tradition' },
];

const renderForm = (props: Partial<Extract<BillFormProps, { kind?: 'bill' }>> = {}) =>
  render(<BillForm categories={categories} today="2026-12-04" onSubmit={vi.fn()} {...props} />);

describe('BillForm', () => {
  it('saves a monthly bill', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });
    await userEvent.type(screen.getByLabelText('Name'), 'Internet');
    await userEvent.type(screen.getByLabelText('Amount'), '7500');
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
      paymentUrl: '',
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

  it('saves a payment website as a full web address', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit, initialValues: { name: 'Internet', amountCents: 7500 } });
    await userEvent.type(screen.getByLabelText('Payment website (optional)'), 'xfinity.com/pay');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ paymentUrl: 'https://xfinity.com/pay' }),
    );
  });

  it('refuses a payment website that isn’t a web address', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit, initialValues: { name: 'Internet', amountCents: 7500 } });
    await userEvent.type(screen.getByLabelText('Payment website (optional)'), 'hunter2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a web address, like example.com')).toBeInTheDocument();
  });

  describe('debt mode', () => {
    const renderDebt = (onSubmit = vi.fn()) =>
      render(
        <BillForm kind="debt" categories={categories} today="2026-12-04" onSubmit={onSubmit} />,
      );

    it('saves the balance, interest rate, and payments', async () => {
      const onSubmit = vi.fn();
      renderDebt(onSubmit);
      expect(screen.queryByRole('radio', { name: 'Bill' })).not.toBeInTheDocument();
      expect(screen.queryByRole('switch', { name: /amount changes/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Category/ })).not.toBeInTheDocument();
      await userEvent.type(screen.getByLabelText('Name'), 'Car loan');
      await userEvent.type(screen.getByLabelText('Balance owed'), '1000000');
      await userEvent.type(screen.getByLabelText('Interest rate (APR %)'), '6.5');
      await userEvent.type(screen.getByLabelText('Minimum payment'), '30000');
      await userEvent.type(screen.getByLabelText('Planned payment'), '40000');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));
      expect(onSubmit).toHaveBeenCalledWith({
        name: 'Car loan',
        amountKind: 'fixed',
        schedule: { kind: 'monthlyOnDay', day: 4 },
        autoPay: false,
        graceDays: 0,
        notes: '',
        paymentUrl: '',
        balanceCents: 1_000_000,
        aprPercent: 6.5,
        minimumPaymentCents: 30_000,
        plannedPaymentCents: 40_000,
      });
    });

    it('stops a planned payment below the minimum', async () => {
      const onSubmit = vi.fn();
      renderDebt(onSubmit);
      await userEvent.type(screen.getByLabelText('Name'), 'Card');
      await userEvent.type(screen.getByLabelText('Balance owed'), '200000');
      await userEvent.type(screen.getByLabelText('Interest rate (APR %)'), '24');
      await userEvent.type(screen.getByLabelText('Minimum payment'), '5000');
      await userEvent.type(screen.getByLabelText('Planned payment'), '2500');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));
      expect(
        screen.getByText('Planned payment is less than the minimum ($50.00)'),
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('asks for an interest rate between 0 and 100', async () => {
      renderDebt();
      await userEvent.type(screen.getByLabelText('Interest rate (APR %)'), '120');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));
      expect(screen.getByText('Enter a rate from 0 to 100')).toBeInTheDocument();
    });
  });

  it('one-time mode asks only for name, amount, due date, category, and auto-pay', async () => {
    const onSubmit = vi.fn();
    renderForm({
      onSubmit,
      isOneTime: true,
      initialValues: { schedule: { kind: 'once', date: '2026-12-10' } },
    });
    expect(screen.queryByRole('radiogroup', { name: 'Type' })).not.toBeInTheDocument();
    expect(screen.queryByText('Repeats')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Notes (optional)')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Due date')).toHaveValue('2026-12-10');
    await userEvent.type(screen.getByLabelText('Name'), 'Plumber');
    await userEvent.type(screen.getByLabelText('Amount'), '25000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'bill',
        name: 'Plumber',
        amountCents: 25000,
        schedule: { kind: 'once', date: '2026-12-10' },
      }),
    );
  });
});

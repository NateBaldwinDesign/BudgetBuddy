import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { BillOccurrence } from '../../data/schemas';
import { OccurrenceDetailSheet } from './OccurrenceDetailSheet';

const occurrence: BillOccurrence = {
  id: 'power_2026-12-10',
  itemId: 'power',
  itemKind: 'bill',
  name: 'Power',
  categoryId: 'cat-utilities',
  dueDate: '2026-12-10',
  originalDueDate: '2026-12-10',
  periodId: 'pay-2026-12-04',
  plannedAmountCents: 12000,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  plannedPayoff: false,
  notes: '',
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const periods = [
  { id: 'pay-2026-12-04', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'pay-2026-12-18', startDate: '2026-12-18', endDate: '2026-12-31' },
];

const renderSheet = (props: Partial<Parameters<typeof OccurrenceDetailSheet>[0]> = {}) => {
  const onSave = vi.fn().mockResolvedValue(null);
  const onClose = vi.fn();
  render(
    <OccurrenceDetailSheet
      occurrence={occurrence}
      periods={periods}
      today="2026-12-12"
      onSave={onSave}
      onClose={onClose}
      {...props}
    />,
  );
  return { onSave, onClose };
};

describe('OccurrenceDetailSheet', () => {
  it('links to the saved payment website in a new tab', () => {
    renderSheet({ paymentUrl: 'https://pay.example.com/' });
    const link = screen.getByRole('link', { name: /Pay online/ });
    expect(link).toHaveAttribute('href', 'https://pay.example.com/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('shows no link without a usable payment website', () => {
    renderSheet({ paymentUrl: 'javascript:alert(1)' });
    expect(screen.queryByRole('link', { name: /Pay online/ })).not.toBeInTheDocument();
  });

  it('opens ready to record the actual amount when marking an estimated bill paid', async () => {
    const { onSave, onClose } = renderSheet({ isMarkingPaid: true });
    expect(screen.getByRole('switch', { name: 'Paid' })).toBeChecked();
    const amount = screen.getByRole('textbox', { name: 'Amount paid' });
    await userEvent.clear(amount);
    await userEvent.type(amount, '131.40');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith('power_2026-12-10', {
      isPaid: true,
      actualAmountCents: 13140,
      paidDate: '2026-12-12',
      dueDate: '2026-12-10',
      notes: '',
      plannedPayoff: false,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('can start from an amount and date paid, e.g. from the bank', async () => {
    const { onSave } = renderSheet({
      isMarkingPaid: true,
      initialPayment: { amountCents: 13140, paidDate: '2026-12-11' },
    });
    expect(screen.getByRole('textbox', { name: 'Amount paid' })).toHaveValue('131.40');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(
      'power_2026-12-10',
      expect.objectContaining({ isPaid: true, actualAmountCents: 13140, paidDate: '2026-12-11' }),
    );
  });

  it('hides the paid date for an unpaid bill and keeps the planned amount as planned', async () => {
    const { onSave } = renderSheet();
    expect(screen.queryByLabelText('Date paid')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(
      'power_2026-12-10',
      expect.objectContaining({ isPaid: false, actualAmountCents: null, paidDate: null }),
    );
  });

  it('can label a bill as being paid off, while it still counts as a bill', async () => {
    const { onSave } = renderSheet();
    expect(
      screen.getByText(
        'Still counts as a bill. The summary also shows what’s left if it’s paid off.',
      ),
    ).toBeInTheDocument();
    const toggle = screen.getByRole('switch', { name: 'Planning to pay this off' });
    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(
      'power_2026-12-10',
      expect.objectContaining({ plannedPayoff: true }),
    );
  });

  it('shows which paycheck a new due date falls in', async () => {
    renderSheet();
    const due = screen.getByLabelText('Due date');
    await userEvent.clear(due);
    await userEvent.type(due, '2026-12-20');
    expect(
      screen.getByText('In the Dec 18 – Dec 31 paycheck. Only this bill moves.'),
    ).toBeInTheDocument();
  });

  it('refuses a due date outside every pay period', async () => {
    const { onSave } = renderSheet();
    const due = screen.getByLabelText('Due date');
    await userEvent.clear(due);
    await userEvent.type(due, '2027-03-01');
    expect(screen.getByText('Pick a date inside one of your pay periods.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows a problem message from saving', async () => {
    renderSheet({ onSave: vi.fn().mockResolvedValue('That bill no longer exists.') });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That bill no longer exists.');
  });
});

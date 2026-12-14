import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DebtCard } from './DebtCard';

const base = { name: 'Car loan', balanceCents: 1_000_000, aprPercent: 6.5, paidCents: 0 };

describe('DebtCard', () => {
  it('shows the balance, rate, and payoff date', () => {
    render(
      <DebtCard
        {...base}
        payoff={{
          status: 'paying',
          payoffDate: '2029-03-10',
          paymentsLeft: 27,
          totalInterestCents: 70_000,
        }}
      />,
    );
    expect(screen.getByText('$10,000.00 left')).toBeInTheDocument();
    expect(screen.getByText('6.5% APR')).toBeInTheDocument();
    expect(screen.getByText('Paid off by Mar 2029 · 27 payments')).toBeInTheDocument();
  });

  it('shows how much has been paid down', () => {
    render(<DebtCard {...base} paidCents={1_000_000} payoff={{ status: 'never' }} />);
    expect(screen.getByRole('meter', { name: 'Car loan' })).toHaveAttribute(
      'aria-valuetext',
      '$10,000.00 of $20,000.00 paid',
    );
  });

  it('shows the payment amount and schedule so similar debts are easy to tell apart', () => {
    render(
      <DebtCard
        {...base}
        paymentCents={40_000}
        schedule={{ kind: 'monthlyOnDay', day: 15 }}
        payoff={{ status: 'never' }}
      />,
    );
    expect(screen.getByText(/^\$400\.00 payment · /)).toBeInTheDocument();
  });

  it('says in words how much has been paid, even when nothing has', () => {
    render(<DebtCard {...base} payoff={{ status: 'never' }} />);
    expect(screen.getByText('$0.00 of $10,000.00 paid so far')).toBeInTheDocument();
  });

  it('warns when the payment never pays it off', () => {
    render(<DebtCard {...base} payoff={{ status: 'never' }} />);
    expect(screen.getByText('Never pays off at this payment')).toBeInTheDocument();
  });

  it('celebrates a paid-off debt', () => {
    render(<DebtCard {...base} balanceCents={0} payoff={{ status: 'paidOff' }} />);
    expect(screen.getByText('Paid off')).toBeInTheDocument();
  });

  it('opens the debt to edit', async () => {
    const onEdit = vi.fn();
    render(<DebtCard {...base} payoff={{ status: 'never' }} onEdit={onEdit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Car loan' }));
    expect(onEdit).toHaveBeenCalled();
  });

  it('links its name to the debt’s own page when given one', () => {
    render(<DebtCard {...base} href="/debts/car" payoff={{ status: 'never' }} />);
    expect(screen.getByRole('link', { name: 'Car loan' })).toHaveAttribute('href', '/debts/car');
  });
});

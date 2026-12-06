import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DebtPayoffPlanner } from './DebtPayoffPlanner';

const monthly = { kind: 'monthlyOnDay', day: 15 } as const;
const card = {
  name: 'Chase Freedom',
  balanceCents: 645_823,
  aprPercent: 26.74,
  plannedPaymentCents: 10_000,
  schedule: monthly,
};

const renderPlanner = (debt = card) => render(<DebtPayoffPlanner debt={debt} today="2026-12-01" />);

describe('DebtPayoffPlanner', () => {
  it('explains why the current payment never pays off', () => {
    renderPlanner();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Never pays off: about $143.91 of interest is added each payment, more than the $100.00 payment.',
    );
  });

  it('puts the payment to try between the chart and the plans', () => {
    renderPlanner();
    const chart = screen.getByRole('img', { name: /Balance over time/ });
    const field = screen.getByLabelText('Try a payment');
    const plans = screen.getByRole('list', { name: 'Payoff plans' });
    expect(chart.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(field.compareDocumentPosition(plans) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Try a different payment/ })).toBeNull();
  });

  it('compares your payment with paying off in 12 and 6 months', () => {
    renderPlanner();
    const plans = within(screen.getByRole('list', { name: 'Payoff plans' })).getAllByRole(
      'listitem',
    );
    expect(plans.map((plan) => plan.querySelector('h3')?.textContent)).toEqual([
      'Your payment',
      'Paid off in 12 months',
      'Paid off in 6 months',
    ]);
    expect(plans[1]).toHaveTextContent(/Paid off by Nov 2027/);
    expect(plans[1]).toHaveTextContent(/Total cost/);
  });

  it('shows the payoff date for a payment you try, without saving it', async () => {
    renderPlanner();
    const field = screen.getByLabelText('Try a payment');
    await userEvent.clear(field);
    await userEvent.type(field, '100000');
    await userEvent.tab();

    expect(screen.getByRole('status')).toHaveTextContent(/Paid off by Jul 2027 · 8 payments/);
    const plans = within(screen.getByRole('list', { name: 'Payoff plans' })).getAllByRole(
      'listitem',
    );
    expect(plans[1]?.querySelector('h3')).toHaveTextContent('Trying $1,000.00');
  });

  it('draws the plans that pay off on the balance chart', () => {
    renderPlanner();
    expect(screen.getByRole('img', { name: /Balance over time/ })).toBeInTheDocument();
  });

  it('says so when the debt is paid off', () => {
    renderPlanner({ ...card, balanceCents: 0 });
    expect(screen.getByText(/This debt is paid off/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Payoff plans' })).not.toBeInTheDocument();
  });
});

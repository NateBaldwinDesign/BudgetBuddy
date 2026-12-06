import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PeriodTotals } from '../../functions/summarizePeriod';
import { PeriodSummary } from './PeriodSummary';

const totals = (extra: Partial<PeriodTotals> = {}): PeriodTotals => ({
  incomeInCents: 320000,
  incomeNotReceivedCents: 0,
  billsCents: 120000,
  allowancesCents: 50000,
  overagesCents: 0,
  nonBudgetSpendingCents: 0,
  leftInPaycheckCents: 150000,
  payoffCents: 0,
  leftIfPaidOffCents: 150000,
  ...extra,
});

const labels = () => Array.from(document.querySelectorAll('dt')).map((term) => term.textContent);

describe('PeriodSummary', () => {
  it('leads with what is left in the paycheck and says it is on track', () => {
    render(<PeriodSummary totals={totals()} />);
    expect(document.querySelector('.period-summary__hero-label')?.textContent).toBe(
      'Left in paycheck',
    );
    expect(document.querySelector('.period-summary__hero-amount')?.textContent).toBe('$1,500.00');
    expect(screen.getByRole('status')).toHaveTextContent('On track');
  });

  it('reads top to bottom like the math, even with no allowances', () => {
    render(<PeriodSummary totals={totals({ allowancesCents: 0, leftInPaycheckCents: 200000 })} />);
    expect(labels()).toEqual(['Money in', 'Bills', 'Allowances', 'Left in paycheck']);
  });

  it('adds overages and non-budget spending lines when there are some', () => {
    render(
      <PeriodSummary
        totals={totals({
          overagesCents: 16300,
          nonBudgetSpendingCents: 4500,
          leftInPaycheckCents: 129200,
        })}
      />,
    );
    expect(labels()).toEqual([
      'Money in',
      'Bills',
      'Allowances',
      'Overages',
      'Non-budget spending',
      'Left in paycheck',
    ]);
    expect(screen.getByText('-$163.00')).toBeInTheDocument();
    expect(screen.getByText('-$45.00')).toBeInTheDocument();
  });

  it('shows what would be left if planned payoffs happen', () => {
    const { rerender } = render(<PeriodSummary totals={totals()} />);
    expect(screen.queryByText(/If debts are paid off/)).not.toBeInTheDocument();
    rerender(<PeriodSummary totals={totals({ payoffCents: 90000, leftIfPaidOffCents: 240000 })} />);
    expect(
      screen.getByText('If debts are paid off: $2,400.00 (+$900.00 back)'),
    ).toBeInTheDocument();
  });

  it('warns when more goes out than comes in', () => {
    render(<PeriodSummary totals={totals({ leftInPaycheckCents: -1000 })} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      '$10.00 more is going out than coming in.',
    );
  });

  it('can hide the status line', () => {
    render(<PeriodSummary totals={totals({})} showStatus={false} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says how much money in has not arrived yet', () => {
    const { rerender } = render(<PeriodSummary totals={totals()} />);
    expect(screen.queryByText(/not received yet/)).not.toBeInTheDocument();
    rerender(<PeriodSummary totals={totals({ incomeNotReceivedCents: 160000 })} />);
    expect(screen.getByText('Includes $1,600.00 not received yet')).toBeInTheDocument();
  });

  describe('bank check', () => {
    const bank = { bankCents: 100000, unpaidBillsCents: 30000, allowanceLeftCents: 15000 };

    it('shows extra money we can budget, with how it was worked out', () => {
      render(<PeriodSummary totals={totals()} bankCheck={{ ...bank, differenceCents: 55000 }} />);
      const check = screen.getByRole('region', { name: 'Bank check' });
      expect(check).toHaveTextContent('Extra $550.00 you can budget');
      expect(check).toHaveTextContent(
        '$1,000.00 in the bank − $300.00 unpaid bills − $150.00 allowance money left',
      );
    });

    it('says how far behind we are', () => {
      render(<PeriodSummary totals={totals()} bankCheck={{ ...bank, differenceCents: -2500 }} />);
      expect(screen.getByRole('region', { name: 'Bank check' })).toHaveTextContent(
        'Behind $25.00 — time to catch up',
      );
    });

    it('says when the bank matches exactly', () => {
      render(<PeriodSummary totals={totals()} bankCheck={{ ...bank, differenceCents: 0 }} />);
      expect(screen.getByRole('region', { name: 'Bank check' })).toHaveTextContent(
        'The bank matches what’s still needed',
      );
    });

    it('is hidden without a bank check', () => {
      render(<PeriodSummary totals={totals()} />);
      expect(screen.queryByRole('region', { name: 'Bank check' })).not.toBeInTheDocument();
    });
  });
});

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PeriodTotals } from '../../functions/summarizePeriod';
import { PeriodSummary } from './PeriodSummary';

const totals = (extra: Partial<PeriodTotals> = {}): PeriodTotals => ({
  incomeIn: 320000,
  incomeNotReceived: 0,
  billsPlanned: 120000,
  billsPaid: 0,
  plannedExpenses: 0,
  limitsTotal: 0,
  unassignedSpent: 0,
  overspent: 0,
  leftAfterBills: 200000,
  freeToSpend: 200000,
  ...extra,
});

describe('PeriodSummary', () => {
  it('leads with what is left after bills and says it is on track', () => {
    render(<PeriodSummary totals={totals()} />);
    expect(screen.getByText('Left after bills')).toBeInTheDocument();
    expect(screen.getByText('$2,000.00')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('On track');
    expect(screen.queryByText('Everyday spending')).not.toBeInTheDocument();
  });

  it('leads with free-to-spend once there are spending limits, and warns when short', () => {
    render(<PeriodSummary totals={totals({ limitsTotal: 250000, freeToSpend: -50000 })} />);
    expect(document.querySelector('.period-summary__hero-label')?.textContent).toBe(
      'Free to spend',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Everyday spending is $500.00 more than what’s left after bills.',
    );
  });

  it('reads top to bottom: what is left after bills comes before everyday spending and the final total', () => {
    render(<PeriodSummary totals={totals({ limitsTotal: 250000, freeToSpend: -50000 })} />);
    const labels = Array.from(document.querySelectorAll('dt')).map((term) => term.textContent);
    expect(labels).toEqual([
      'Money in',
      'Bills',
      'Left after bills',
      'Everyday spending',
      'Free to spend',
    ]);
  });

  it('warns when bills are more than the money coming in', () => {
    render(<PeriodSummary totals={totals({ leftAfterBills: -1000, freeToSpend: -1000 })} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Bills are $10.00 more than the money coming in.',
    );
  });

  it('can hide the status line', () => {
    render(<PeriodSummary totals={totals({})} showStatus={false} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says how much money in has not arrived yet', () => {
    const { rerender } = render(<PeriodSummary totals={totals()} />);
    expect(screen.queryByText(/not received yet/)).not.toBeInTheDocument();
    rerender(<PeriodSummary totals={totals({ incomeNotReceived: 160000 })} />);
    expect(screen.getByText('Includes $1,600.00 not received yet')).toBeInTheDocument();
  });

  it('lists unassigned expenses and leads with free-to-spend when there are some', () => {
    render(<PeriodSummary totals={totals({ unassignedSpent: 4500, freeToSpend: 195500 })} />);
    expect(screen.getByText('Unassigned expenses')).toBeInTheDocument();
    expect(screen.getByText('-$45.00')).toBeInTheDocument();
    expect(document.querySelector('.period-summary__hero-label')?.textContent).toBe(
      'Free to spend',
    );
  });

  it('shows spending over allowances and takes it out of free to spend', () => {
    render(
      <PeriodSummary
        totals={totals({ limitsTotal: 50000, overspent: 16300, freeToSpend: 133700 })}
      />,
    );
    expect(screen.getByText('Over allowances')).toBeInTheDocument();
    expect(screen.getByText('-$163.00')).toBeInTheDocument();
    expect(document.querySelector('.period-summary__hero-amount')?.textContent).toBe('$1,337.00');
  });

  it('shows the free-to-spend breakdown when an allowance with no limit is overspent', () => {
    render(<PeriodSummary totals={totals({ overspent: 16300, freeToSpend: 183700 })} />);
    expect(screen.getByText('Over allowances')).toBeInTheDocument();
    expect(document.querySelector('.period-summary__hero-label')?.textContent).toBe(
      'Free to spend',
    );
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

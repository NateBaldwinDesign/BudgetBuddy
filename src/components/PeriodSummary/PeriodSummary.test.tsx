import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { PeriodTotals } from '../../functions/summarizePeriod';
import { PeriodSummary } from './PeriodSummary';

const totals = (extra: Partial<PeriodTotals> = {}): PeriodTotals => ({
  incomeInCents: 320000,
  incomeNotReceivedCents: 0,
  carryoverCents: 0,
  correctionCents: 0,
  billsCents: 120000,
  allowancesCents: 50000,
  overagesCents: 0,
  nonBudgetSpendingCents: 0,
  savingsCents: 0,
  setAsideCents: 0,
  leftInPaycheckCents: 150000,
  payoffCents: 0,
  leftIfPaidOffCents: 150000,
  ...extra,
});

const labels = () => Array.from(document.querySelectorAll('dt')).map((term) => term.textContent);

describe('PeriodSummary', () => {
  it('distinguishes mini budget purchases, unused reserves, and money released into this paycheck', () => {
    render(
      <PeriodSummary
        totals={totals({
          miniBudgetSpendingCents: 10000,
          setAsideCents: 20000,
          releasedReserveCents: 5000,
        })}
      />,
    );
    expect(labels()).toEqual([
      'Money in',
      'Bills',
      'Allowances',
      'Set aside',
      'Mini budget purchases',
      'Released reserve',
      'Left in paycheck',
    ]);
  });

  it('does not present an incomplete source calculation as a trustworthy balance', () => {
    render(
      <PeriodSummary
        totals={totals({
          accountingIssues: ['Holiday funding needs its availability date reviewed.'],
        })}
      />,
    );
    expect(document.querySelector('.period-summary__hero-amount')).toHaveTextContent(
      'Needs your choice',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Holiday funding needs its availability date reviewed.',
    );
    expect(screen.queryByText('On track')).not.toBeInTheDocument();
  });
  it('distinguishes a balanced plan from completed money movements', () => {
    render(
      <PeriodSummary
        totals={totals({
          savingsCents: 20000,
          savingsNotTransferredCents: 10000,
          setAsideCents: 5000,
          setAsideNotTransferredCents: 2500,
        })}
        hasTasks
        footer={<button>Still to do</button>}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Plan balances');
    expect(screen.getByText('Includes $100.00 not transferred yet')).toBeInTheDocument();
    expect(screen.getByText('Includes $25.00 not transferred yet')).toBeInTheDocument();
    expect(screen.getByText('Based on your plan, not your bank balance.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Still to do' })).toBeInTheDocument();
  });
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

  it('shows a savings line after allowances only when goals have money set aside', () => {
    const { rerender } = render(<PeriodSummary totals={totals()} />);
    expect(labels()).not.toContain('Savings');
    rerender(<PeriodSummary totals={totals({ savingsCents: 20000 })} />);
    expect(labels()).toEqual(['Money in', 'Bills', 'Allowances', 'Savings', 'Left in paycheck']);
    expect(screen.getByText('-$200.00')).toBeInTheDocument();
  });

  it('shows a set aside line after savings only when a mini budget gets money', () => {
    const { rerender } = render(<PeriodSummary totals={totals()} />);
    expect(labels()).not.toContain('Set aside');
    rerender(<PeriodSummary totals={totals({ savingsCents: 20000, setAsideCents: 5000 })} />);
    expect(labels()).toEqual([
      'Money in',
      'Bills',
      'Allowances',
      'Savings',
      'Set aside',
      'Left in paycheck',
    ]);
    expect(screen.getByText('-$50.00')).toBeInTheDocument();
  });

  it('shows a balance correction line only when there is one', () => {
    const { rerender } = render(<PeriodSummary totals={totals()} />);
    expect(labels()).not.toContain('Balance correction');
    rerender(<PeriodSummary totals={totals({ correctionCents: -4000 })} />);
    expect(labels()).toEqual([
      'Money in',
      'Bills',
      'Allowances',
      'Balance correction',
      'Left in paycheck',
    ]);
    expect(screen.getByText('-$40.00')).toBeInTheDocument();
  });

  describe('from last paycheck', () => {
    it('shows the line after money in, with our estimate and a way to fix it', async () => {
      const onFixCarryover = vi.fn();
      render(
        <PeriodSummary
          totals={totals({ carryoverCents: 2500 })}
          carryover={{ cents: 2500, calculatedCents: 2500, isCorrected: false }}
          onFixCarryover={onFixCarryover}
        />,
      );
      expect(labels()).toEqual([
        'Money in',
        'From last paycheck',
        'Bills',
        'Allowances',
        'Left in paycheck',
      ]);
      expect(screen.getByText('$25.00')).toBeInTheDocument();
      expect(screen.getByText('Our estimate')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Fix amount' }));
      expect(onFixCarryover).toHaveBeenCalled();
    });

    it('says when the amount was entered by hand', () => {
      render(
        <PeriodSummary
          totals={totals({ carryoverCents: -1000 })}
          carryover={{ cents: -1000, calculatedCents: 99000, isCorrected: true }}
        />,
      );
      expect(screen.getByText('-$10.00')).toBeInTheDocument();
      expect(screen.getByText('You entered this. Our estimate: $990.00')).toBeInTheDocument();
    });
  });
});

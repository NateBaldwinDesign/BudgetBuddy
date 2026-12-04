import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { BalanceSuggestion } from '../../functions/suggestBalance';
import { BalanceReview } from './BalanceReview';

const suggestion: BalanceSuggestion = {
  moves: [
    {
      itemId: 'mortgage',
      name: 'Mortgage',
      amountCents: 150000,
      fromPeriodId: 'p3',
      toPeriodId: 'p2',
      dueDate: '2027-01-01',
      payBy: '2027-01-01',
    },
    {
      itemId: 'internet',
      name: 'Internet',
      amountCents: 7500,
      fromPeriodId: 'p3',
      toPeriodId: 'p1',
      dueDate: '2027-01-10',
      payBy: '2027-01-13',
    },
  ],
  before: [
    { periodId: 'p1', startDate: '2026-12-04', totalCents: 7500 },
    { periodId: 'p2', startDate: '2026-12-18', totalCents: 0 },
    { periodId: 'p3', startDate: '2027-01-01', totalCents: 157500 },
  ],
  after: [
    { periodId: 'p1', startDate: '2026-12-04', totalCents: 15000 },
    { periodId: 'p2', startDate: '2026-12-18', totalCents: 150000 },
    { periodId: 'p3', startDate: '2027-01-01', totalCents: 0 },
  ],
};

describe('BalanceReview', () => {
  it('explains each suggested move and why it is safe', () => {
    render(<BalanceReview suggestion={suggestion} onApply={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('checkbox', { name: /Mortgage · \$1,500\.00/ })).toBeInTheDocument();
    expect(
      screen.getByText('Jan 1 → Dec 18 paycheck · Due Jan 1, safe to pay until Jan 1'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Jan 1 → Dec 4 paycheck · Due Jan 10, safe to pay until Jan 13'),
    ).toBeInTheDocument();
  });

  it('applies only the moves we leave checked', async () => {
    const onApply = vi.fn();
    render(<BalanceReview suggestion={suggestion} onApply={onApply} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole('checkbox', { name: /Internet/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Apply 1 change' }));
    expect(onApply).toHaveBeenCalledWith([suggestion.moves[0]]);
  });

  it('can’t apply when nothing is checked', async () => {
    render(<BalanceReview suggestion={suggestion} onApply={vi.fn()} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole('checkbox', { name: /Internet/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Mortgage/ }));
    expect(screen.getByRole('button', { name: 'Apply 0 changes' })).toBeDisabled();
  });

  it('says "Not now" to leave without changes', async () => {
    const onCancel = vi.fn();
    render(<BalanceReview suggestion={suggestion} onApply={vi.fn()} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('says when bills are already balanced', () => {
    const even = [
      { periodId: 'p1', startDate: '2026-12-04', totalCents: 100000 },
      { periodId: 'p2', startDate: '2026-12-18', totalCents: 95000 },
    ];
    render(
      <BalanceReview
        suggestion={{ moves: [], before: even, after: even }}
        onApply={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByText('Your bills are already balanced')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Apply/ })).not.toBeInTheDocument();
  });

  it('is honest when totals are uneven but nothing can move without paying late', () => {
    render(
      <BalanceReview
        suggestion={{ ...suggestion, moves: [], after: suggestion.before }}
        onApply={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByText('This is as even as we can make it')).toBeInTheDocument();
    expect(screen.queryByText('Your bills are already balanced')).not.toBeInTheDocument();
    expect(screen.getByText(/paid late or too far ahead/)).toBeInTheDocument();
  });

  it('says when there isn’t enough to balance yet', () => {
    render(
      <BalanceReview
        suggestion={{ moves: [], before: suggestion.before.slice(0, 1), after: [] }}
        onApply={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByText('Not enough to balance yet')).toBeInTheDocument();
  });
});

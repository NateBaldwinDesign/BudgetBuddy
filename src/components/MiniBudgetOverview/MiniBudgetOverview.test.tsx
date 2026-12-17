import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MiniBudgetSummary } from '../../functions/summarizeMiniBudget';
import { MiniBudgetOverview } from './MiniBudgetOverview';

const summary: MiniBudgetSummary = {
  totalCents: 100000,
  plannedCents: 90000,
  spentCents: 32500,
  leftToPlanCents: 10000,
  leftToSpendCents: 67500,
  notPlannedYetSpentCents: 2500,
  groups: [
    {
      id: 'kids',
      name: 'Kids',
      plannedCents: 40000,
      spentCents: 30000,
      lines: [
        { id: 'ava', name: 'Ava', plannedCents: 20000, spentCents: 30000 },
        { id: 'ben', name: 'Ben', plannedCents: 20000, spentCents: 0 },
      ],
    },
  ],
};

describe('MiniBudgetOverview', () => {
  it('shows the target, lifetime spending, and separate reserves', () => {
    render(<MiniBudgetOverview summary={summary} />);
    const totals = screen.getByRole('region', { name: 'Totals' });
    expect(within(totals).getByText('Spending target').nextSibling).toHaveTextContent('$1,000.00');
    expect(within(totals).getByText('Planned').nextSibling).toHaveTextContent('$900.00');
    expect(within(totals).getByText('Spent in total').nextSibling).toHaveTextContent('$325.00');
    expect(within(totals).getByText('Left against target').nextSibling).toHaveTextContent(
      '$675.00',
    );
  });

  it('says how much is over instead of left when spending passes the money in', () => {
    render(<MiniBudgetOverview summary={{ ...summary, leftToSpendCents: -1200 }} />);
    expect(screen.getByText('Left against target').nextSibling).toHaveTextContent('-$12.00');
  });

  it('does not call an unset target zero and separates future reserve', () => {
    render(
      <MiniBudgetOverview
        summary={{ ...summary, targetCents: null, leftToSpendCents: null }}
        availableCents={0}
        futureReservedCents={28000}
      />,
    );
    expect(screen.getByText('Spending target').nextSibling).toHaveTextContent('Not set');
    expect(screen.getByText('Reserved and available').nextSibling).toHaveTextContent('$0.00');
    expect(screen.getByText('Reserved for later').nextSibling).toHaveTextContent('$280.00');
  });

  it('lists each group and line with spent of planned, and flags lines that are over', () => {
    render(<MiniBudgetOverview summary={summary} />);
    const kids = screen.getByRole('region', { name: 'Kids' });
    expect(within(kids).getByText('$300.00 spent of $400.00')).toBeInTheDocument();
    const rows = within(kids).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Ava$300.00 spent of $200.00 (over by $100.00)');
    expect(rows[1]).toHaveTextContent('Ben$0.00 spent of $200.00');
  });

  it('shows money spent on purchases not planned yet', () => {
    render(<MiniBudgetOverview summary={summary} />);
    expect(screen.getByText('Not planned yet').nextSibling).toHaveTextContent('$25.00 spent');
  });

  it('explains what to do when nothing is planned', () => {
    render(<MiniBudgetOverview summary={{ ...summary, groups: [], notPlannedYetSpentCents: 0 }} />);
    expect(screen.getByText(/Nothing planned yet/)).toBeInTheDocument();
  });
});

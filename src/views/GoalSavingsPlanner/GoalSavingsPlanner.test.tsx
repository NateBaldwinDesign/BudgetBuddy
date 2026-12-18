import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { GoalSavingsPlanner, type GoalSavingsPlannerProps } from './GoalSavingsPlanner';

const vacation: GoalSavingsPlannerProps['goal'] = {
  balanceCents: 100_000,
  targetCents: 500_000,
  targetDate: '2027-06-30',
  regularAmountCents: 50_000,
  frequency: 'paycheck',
};

const renderPlanner = (goal = vacation) =>
  render(<GoalSavingsPlanner goal={goal} today="2027-01-01" payPeriodDays={14} />);

const planItems = () =>
  within(screen.getByRole('list', { name: 'Savings plans' })).getAllByRole('listitem');
const planNames = () => planItems().map((plan) => plan.querySelector('h3')?.textContent);

describe('GoalSavingsPlanner', () => {
  it('compares your amount with reaching it by your date, in 12 months, and in 6 months', () => {
    renderPlanner();
    expect(planNames()).toEqual([
      'Your amount',
      'By your target date',
      'Reach it in 12 months',
      'Reach it in 6 months',
    ]);
    expect(planItems()[0]).toHaveTextContent('$500.00 each paycheck');
    expect(planItems()[0]).toHaveTextContent('Reach it by Apr 23, 2027 · 8 paychecks');
    expect(screen.getByRole('img', { name: /Savings over time/ })).toBeInTheDocument();
  });

  it('leaves out the target-date plan when the goal has no date', () => {
    renderPlanner({ ...vacation, targetDate: null });
    expect(planNames()).not.toContain('By your target date');
  });

  it('shows when you would reach it with an amount you try', async () => {
    renderPlanner();
    const field = screen.getByLabelText('Try an amount');
    await userEvent.clear(field);
    await userEvent.type(field, '100000');
    await userEvent.tab();

    expect(planNames()[1]).toBe('Trying $1,000.00');
    expect(planItems()[1]).toHaveTextContent('Reach it by Feb 26, 2027 · 4 paychecks');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Trying $1,000.00 each paycheck: Reach it by Feb 26, 2027 · 4 paychecks',
    );
  });

  it('switching to monthly changes the plans you try, but not your own amount', async () => {
    renderPlanner();
    await userEvent.click(screen.getByRole('radio', { name: 'Each month' }));

    expect(planNames()[1]).toBe('Trying $500.00');
    expect(planItems()[0]).toHaveTextContent('$500.00 each paycheck');
    expect(planItems()[1]).toHaveTextContent('$500.00 each month');
    expect(planItems()[1]).toHaveTextContent('Reach it by Sep 1, 2027 · 8 months');
    expect(planItems()[4]).toHaveTextContent('$666.67 each month');
  });

  it('with no regular amount, starts empty and still shows the timed plans', () => {
    renderPlanner({ ...vacation, regularAmountCents: 0, targetDate: null });
    expect(planNames()).toEqual(['Reach it in 12 months', 'Reach it in 6 months']);
    expect(screen.getByLabelText('Try an amount')).toHaveValue('');
  });
});

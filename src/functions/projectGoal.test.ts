import { describe, expect, it } from 'vitest';
import { projectGoal, type GoalProjectionFields } from './projectGoal';

const goal = (extra: Partial<GoalProjectionFields> = {}): GoalProjectionFields => ({
  balanceCents: 100000,
  targetCents: 500000,
  targetDate: null,
  regularAmountCents: 50000,
  frequency: 'paycheck',
  ...extra,
});

describe('projectGoal', () => {
  it('a goal with no target has nothing to project', () => {
    expect(projectGoal(goal({ targetCents: null }), '2027-01-01', 14)).toEqual({
      kind: 'noTarget',
    });
  });

  it('a reached goal says so', () => {
    expect(projectGoal(goal({ balanceCents: 500000 }), '2027-01-01', 14)).toEqual({
      kind: 'reached',
    });
  });

  it('per paycheck: $4,000 to go at $500 a paycheck takes 8 paychecks', () => {
    expect(projectGoal(goal(), '2027-01-01', 14)).toMatchObject({
      kind: 'saving',
      leftCents: 400000,
      reachDate: '2027-04-23',
    });
  });

  it('per month: $4,000 to go at $1,000 a month takes 4 months', () => {
    const result = projectGoal(
      goal({ frequency: 'month', regularAmountCents: 100000 }),
      '2027-01-31',
      14,
    );
    expect(result).toMatchObject({ reachDate: '2027-05-31' });
  });

  it('with no regular amount there is no finish date', () => {
    expect(projectGoal(goal({ regularAmountCents: 0 }), '2027-01-01', 14)).toMatchObject({
      reachDate: null,
    });
  });

  it('works out what to save each paycheck to hit the target date', () => {
    // 10 weeks to Mar 12 = 5 paychecks; $4,000 ÷ 5 = $800.
    expect(projectGoal(goal({ targetDate: '2027-03-12' }), '2027-01-01', 14)).toMatchObject({
      neededCents: 80000,
      isOnPace: false,
    });
  });

  it('works out what to save each month to hit the target date', () => {
    // Jan 1 → Jul 1 = 6 months; $4,000 ÷ 6 = $666.67 (rounded up so it’s enough).
    expect(
      projectGoal(
        goal({ frequency: 'month', regularAmountCents: 100000, targetDate: '2027-07-01' }),
        '2027-01-01',
        14,
      ),
    ).toMatchObject({ neededCents: 66667, isOnPace: true });
  });

  it('a target date that has passed needs everything left right away', () => {
    expect(projectGoal(goal({ targetDate: '2026-12-01' }), '2027-01-01', 14)).toMatchObject({
      neededCents: 400000,
    });
  });
});

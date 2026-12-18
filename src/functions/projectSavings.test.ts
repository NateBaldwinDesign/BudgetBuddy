import { describe, expect, it } from 'vitest';
import { amountToReachBy, projectSavings } from './projectSavings';

const goal = { balanceCents: 100_000, targetCents: 500_000 };

describe('projectSavings', () => {
  it('a reached goal says so', () => {
    expect(
      projectSavings({ ...goal, balanceCents: 500_000 }, 10_000, 'month', '2027-01-01', 14),
    ).toEqual({
      status: 'reached',
    });
  });

  it('$0 never reaches the goal', () => {
    expect(projectSavings(goal, 0, 'paycheck', '2027-01-01', 14)).toEqual({ status: 'never' });
  });

  it('per paycheck: $4,000 to go at $500 takes 8 paychecks, matching the goal page', () => {
    const result = projectSavings(goal, 50_000, 'paycheck', '2027-01-01', 14);
    expect(result).toMatchObject({ status: 'saving', reachDate: '2027-04-23', depositsLeft: 8 });
    if (result.status !== 'saving') throw new Error('expected saving');
    expect(result.points[0]).toEqual({ date: '2027-01-01', balanceCents: 100_000 });
    expect(result.points[1]).toEqual({ date: '2027-01-15', balanceCents: 150_000 });
    expect(result.points.at(-1)).toEqual({ date: '2027-04-23', balanceCents: 500_000 });
  });

  it('per month: the last deposit is capped at the goal and days do not drift', () => {
    const result = projectSavings(goal, 150_000, 'month', '2027-01-31', 14);
    expect(result).toMatchObject({ status: 'saving', reachDate: '2027-04-30', depositsLeft: 3 });
    if (result.status !== 'saving') throw new Error('expected saving');
    expect(result.points.map((point) => point.date)).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ]);
    expect(result.points.at(-1)?.balanceCents).toBe(500_000);
  });

  it('a tiny amount that would take more than 50 years never reaches it', () => {
    expect(projectSavings(goal, 1, 'month', '2027-01-01', 14)).toEqual({ status: 'never' });
    expect(projectSavings(goal, 1, 'paycheck', '2027-01-01', 14)).toEqual({ status: 'never' });
  });
});

describe('amountToReachBy', () => {
  it('splits what is left over the paychecks before the date', () => {
    expect(amountToReachBy(goal, '2027-04-23', 'paycheck', '2027-01-01', 14)).toBe(50_000);
  });

  it('rounds up so the goal is reached', () => {
    expect(amountToReachBy(goal, '2027-04-01', 'month', '2027-01-01', 14)).toBe(133_334);
  });

  it('gives null when no deposit lands before the date', () => {
    expect(amountToReachBy(goal, '2027-01-10', 'paycheck', '2027-01-01', 14)).toBeNull();
  });

  it('gives null for a reached goal', () => {
    expect(
      amountToReachBy({ ...goal, balanceCents: 600_000 }, '2028-01-01', 'month', '2027-01-01', 14),
    ).toBeNull();
  });
});

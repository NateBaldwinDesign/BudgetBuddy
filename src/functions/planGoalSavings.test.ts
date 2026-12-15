import { describe, expect, it } from 'vitest';
import {
  describeGoalPlan,
  goalPaymentId,
  listGoalSavingsForPeriod,
  totalGoalSavings,
  type GoalPlanFields,
} from './planGoalSavings';

const goal = (extra: Partial<GoalPlanFields> = {}): GoalPlanFields => ({
  id: 'rainy',
  name: 'Rainy day',
  balanceCents: 0,
  targetCents: 1_000_000,
  regularAmountCents: 20000,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  deleted: false,
  ...extra,
});

const periods = [
  { id: 'jan2', startDate: '2027-01-02' },
  { id: 'jan16', startDate: '2027-01-16' },
  { id: 'jan30', startDate: '2027-01-30' },
  { id: 'feb13', startDate: '2027-02-13' },
];

describe('listGoalSavingsForPeriod', () => {
  it('plans each goal’s amount per paycheck', () => {
    expect(listGoalSavingsForPeriod([goal()], [], 'jan16', periods)).toEqual([
      { goalId: 'rainy', name: 'Rainy day', plannedCents: 20000, savedCents: null },
    ]);
  });

  it.each([
    ['split', 'jan2', 10000],
    ['split', 'jan30', 10000],
    ['first', 'jan2', 30000],
    ['first', 'jan16', 0],
    ['second', 'jan16', 30000],
  ] as const)('monthly, %s: %s gets %i', (monthPaycheck, periodId, expected) => {
    const lines = listGoalSavingsForPeriod(
      [goal({ frequency: 'month', monthPaycheck, regularAmountCents: 30000 })],
      [],
      periodId,
      periods,
    );
    expect(lines[0]?.plannedCents ?? 0).toBe(expected);
  });

  it('never plans more than what’s left to reach the target', () => {
    const lines = listGoalSavingsForPeriod([goal({ balanceCents: 995000 })], [], 'jan2', periods);
    expect(lines[0]?.plannedCents).toBe(5000);
  });

  it('leaves out goals with no regular amount, reached goals, and deleted goals', () => {
    const goals = [
      goal({ id: 'a', regularAmountCents: 0 }),
      goal({ id: 'b', balanceCents: 1_000_000 }),
      goal({ id: 'c', deleted: true }),
    ];
    expect(listGoalSavingsForPeriod(goals, [], 'jan2', periods)).toEqual([]);
  });

  it('shows what was saved, even once that reached the goal', () => {
    const activity = [
      { id: goalPaymentId('rainy', 'jan2'), amountCents: 25000, deleted: false },
      { id: goalPaymentId('rainy', 'jan16'), amountCents: 20000, deleted: true },
    ];
    const reached = goal({ balanceCents: 1_000_000 });
    expect(listGoalSavingsForPeriod([reached], activity, 'jan2', periods)).toEqual([
      { goalId: 'rainy', name: 'Rainy day', plannedCents: 20000, savedCents: 25000 },
    ]);
    expect(listGoalSavingsForPeriod([goal()], activity, 'jan16', periods)[0]?.savedCents).toBe(
      null,
    );
  });
});

describe('totalGoalSavings', () => {
  const lines = [
    { goalId: 'a', name: 'A', plannedCents: 20000, savedCents: 25000 },
    { goalId: 'b', name: 'B', plannedCents: 10000, savedCents: null },
  ];
  it('counts saved amounts, and planned ones not saved yet', () => {
    expect(totalGoalSavings(lines, false)).toBe(35000);
  });

  describe('persisted contributions', () => {
    it('keeps individual contributions and suppresses only the matching recurring preview', () => {
      const lines = listGoalSavingsForPeriod(
        [goal()],
        [{ id: 'manual', amountCents: 500, deleted: false }],
        'jan2',
        periods,
        [
          {
            id: goalPaymentId('rainy', 'jan2'),
            goalId: 'rainy',
            periodId: 'jan2',
            amountCents: 1000,
            isTransferred: false,
            deleted: false,
          },
          {
            id: 'manual',
            goalId: 'rainy',
            periodId: 'jan2',
            amountCents: 1500,
            isTransferred: false,
            deleted: false,
          },
        ],
      );
      expect(lines).toHaveLength(2);
      expect(lines[1]).toMatchObject({ planId: 'manual', savedCents: 500, pendingCents: 1000 });
      expect(totalGoalSavings(lines, true)).toBe(2500);
    });
  });
  it('once a paycheck has ended, counts only what was really saved', () => {
    expect(totalGoalSavings(lines, true)).toBe(25000);
  });
});

describe('describeGoalPlan', () => {
  it.each([
    [goal(), 'Saving $200.00 each paycheck'],
    [goal({ frequency: 'month' }), 'Saving $200.00 each month'],
    [
      goal({ frequency: 'month', monthPaycheck: 'second' }),
      'Saving $200.00 each month, on the 2nd paycheck',
    ],
    [goal({ regularAmountCents: 0 }), null],
  ])('%#', (input, expected) => {
    expect(describeGoalPlan(input)).toBe(expected);
  });
});

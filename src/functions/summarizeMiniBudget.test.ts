import { describe, expect, it } from 'vitest';
import {
  doesMiniBudgetOverlap,
  isMiniBudgetOpen,
  summarizeMiniBudget,
} from './summarizeMiniBudget';

const budget = {
  id: 'xmas',
  spendingTargetCents: 60000,
  otherMoneyCents: 10000,
  startDate: '2026-12-01',
  endDate: '2026-12-24',
};
const row = { deleted: false };

describe('summarizeMiniBudget', () => {
  const summary = summarizeMiniBudget({
    budget,
    funding: [
      { ...row, allowanceId: 'xmas', amountCents: 20000 },
      { ...row, allowanceId: 'xmas', amountCents: 30000 },
      { ...row, allowanceId: 'xmas', amountCents: 99999, deleted: true },
      { ...row, allowanceId: 'trip', amountCents: 50000 },
    ],
    groups: [
      { ...row, id: 'kids', allowanceId: 'xmas', name: 'Kids', sortOrder: 1 },
      { ...row, id: 'parents', allowanceId: 'xmas', name: 'Parents', sortOrder: 0 },
    ],
    lines: [
      {
        ...row,
        id: 'a',
        allowanceId: 'xmas',
        groupId: 'kids',
        name: 'Ava',
        plannedCents: 2000,
        sortOrder: 0,
      },
      {
        ...row,
        id: 'b',
        allowanceId: 'xmas',
        groupId: 'parents',
        name: 'Mom',
        plannedCents: 5000,
        sortOrder: 0,
      },
      {
        ...row,
        id: 'gone',
        allowanceId: 'xmas',
        groupId: 'kids',
        name: 'Old',
        plannedCents: 900,
        sortOrder: 1,
        deleted: true,
      },
    ],
    purchases: [
      { ...row, allowanceId: 'xmas', miniBudgetLineId: 'a', amountCents: 2500 },
      { ...row, allowanceId: 'xmas', miniBudgetLineId: null, amountCents: 700 },
      { ...row, allowanceId: 'xmas', miniBudgetLineId: 'gone', amountCents: 100 },
      { ...row, allowanceId: 'food', miniBudgetLineId: null, amountCents: 9000 },
    ],
  });

  it('keeps the target separate from money in, planned, and spent', () => {
    expect(summary).toMatchObject({
      totalCents: 60000,
      moneyInCents: 60000,
      plannedCents: 7000,
      spentCents: 3300,
      leftToPlanCents: 53000,
      leftToSpendCents: 56700,
    });
  });

  it('does not change the target when future funding is added', () => {
    const parts = {
      budget: { ...budget, spendingTargetCents: 12000 },
      groups: [],
      lines: [],
      purchases: [{ ...row, allowanceId: 'xmas', miniBudgetLineId: null, amountCents: 14000 }],
    };
    const before = summarizeMiniBudget({ ...parts, funding: [] });
    const after = summarizeMiniBudget({
      ...parts,
      funding: [{ ...row, allowanceId: 'xmas', amountCents: 25000 }],
    });
    expect(before.leftToSpendCents).toBe(-2000);
    expect(after.leftToSpendCents).toBe(before.leftToSpendCents);
    expect(after.moneyInCents).toBe(35000);
  });

  it('keeps a cleared target unset even with line plans and funding', () => {
    const result = summarizeMiniBudget({
      budget: { ...budget, spendingTargetCents: null },
      funding: [{ ...row, allowanceId: 'xmas', amountCents: 25000 }],
      groups: [{ ...row, id: 'group', allowanceId: 'xmas', name: 'Group', sortOrder: 0 }],
      lines: [
        {
          ...row,
          id: 'line',
          allowanceId: 'xmas',
          groupId: 'group',
          name: 'Line',
          plannedCents: 9000,
          sortOrder: 0,
        },
      ],
      purchases: [],
    });
    expect(result.targetCents).toBeNull();
    expect(result.leftToSpendCents).toBeNull();
    expect(result.plannedCents).toBe(9000);
  });
  it('uses meaningful legacy line planning as a target, never funding', () => {
    const result = summarizeMiniBudget({
      budget: { id: 'xmas', otherMoneyCents: 50000 },
      funding: [],
      purchases: [],
      groups: [{ ...row, id: 'g', allowanceId: 'xmas', name: 'Group', sortOrder: 0 }],
      lines: [
        {
          ...row,
          id: 'l',
          allowanceId: 'xmas',
          groupId: 'g',
          name: 'Line',
          plannedCents: 9000,
          sortOrder: 0,
        },
      ],
    });
    expect(result).toMatchObject({ targetCents: 9000, totalCents: 9000, moneyInCents: 50000 });
  });
  it('keeps an explicit zero target instead of falling back to line planning', () => {
    const result = summarizeMiniBudget({
      budget: { id: 'xmas', otherMoneyCents: 50000, spendingTargetCents: 0 },
      funding: [],
      purchases: [{ ...row, allowanceId: 'xmas', miniBudgetLineId: null, amountCents: 1200 }],
      groups: [{ ...row, id: 'g', allowanceId: 'xmas', name: 'Group', sortOrder: 0 }],
      lines: [
        {
          ...row,
          id: 'l',
          allowanceId: 'xmas',
          groupId: 'g',
          name: 'Line',
          plannedCents: 9000,
          sortOrder: 0,
        },
      ],
    });
    expect(result).toMatchObject({
      targetCents: 0,
      totalCents: 0,
      plannedCents: 9000,
      leftToSpendCents: -1200,
    });
  });
  it('lists groups in order with each line’s planned and spent', () => {
    expect(
      summary.groups.map((group) => [group.name, group.plannedCents, group.spentCents]),
    ).toEqual([
      ['Parents', 5000, 0],
      ['Kids', 2000, 2500],
    ]);
    expect(summary.groups[1]?.lines).toEqual([
      { id: 'a', name: 'Ava', plannedCents: 2000, spentCents: 2500 },
    ]);
  });

  it('counts purchases with no line (or a removed line) as not planned yet', () => {
    expect(summary.notPlannedYetSpentCents).toBe(800);
  });
});

describe('isMiniBudgetOpen', () => {
  it.each([
    ['2026-11-30', false],
    ['2026-12-01', true],
    ['2026-12-24', true],
    ['2026-12-25', false],
  ])('on %s → %s', (date, expected) => {
    expect(isMiniBudgetOpen(budget, date)).toBe(expected);
  });

  it('is always open when it has no dates', () => {
    expect(isMiniBudgetOpen({ startDate: null, endDate: null }, '2030-01-01')).toBe(true);
  });
});

describe('doesMiniBudgetOverlap', () => {
  it.each([
    ['2026-11-13', '2026-11-26', false],
    ['2026-11-27', '2026-12-10', true],
    ['2026-12-11', '2026-12-24', true],
    ['2026-12-24', '2027-01-06', true],
    ['2026-12-25', '2027-01-07', false],
  ])('paycheck %s – %s → %s', (startDate, endDate, expected) => {
    expect(doesMiniBudgetOverlap(budget, { startDate, endDate })).toBe(expected);
  });

  it('an open-ended window overlaps every paycheck', () => {
    expect(
      doesMiniBudgetOverlap(
        { startDate: null, endDate: null },
        { startDate: '2030-01-01', endDate: '2030-01-14' },
      ),
    ).toBe(true);
  });
});

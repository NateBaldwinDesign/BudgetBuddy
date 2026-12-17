import { describe, expect, it } from 'vitest';
import { overspendMiniBudgets } from './overspendMiniBudgets';

const xmas = { id: 'xmas', kind: 'miniBudget' as const, otherMoneyCents: 0, deleted: false };
const food = { id: 'food', kind: 'regular' as const, otherMoneyCents: 0, deleted: false };
const payPeriods = [
  { id: 'dec-4', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'dec-18', startDate: '2026-12-18', endDate: '2026-12-31' },
];
const source = { id: 'reserve', source: 'paycheck' as const, periodId: 'dec-4', goalId: null };

const purchase = (id: string, date: string, periodId: string, amountCents: number) => ({
  id,
  date,
  periodId,
  amountCents,
  allowanceId: 'xmas',
  deleted: false,
});

describe('overspendMiniBudgets', () => {
  it('charges every purchase to its paycheck when no money was added', () => {
    const result = overspendMiniBudgets({
      payPeriods,
      allowances: [xmas],
      funding: [],
      purchases: [
        purchase('a', '2026-12-13', 'dec-4', 37589),
        purchase('b', '2026-12-20', 'dec-18', 1000),
      ],
    });
    expect(Object.fromEntries(result)).toEqual({ 'dec-4': 37589, 'dec-18': 1000 });
  });

  it('charges only the part past the money added, to the paycheck that went over', () => {
    const result = overspendMiniBudgets({
      payPeriods,
      allowances: [{ ...xmas, otherMoneyCents: 5000, otherMoneyAvailableDate: '2026-12-01' }],
      funding: [{ ...source, allowanceId: 'xmas', amountCents: 10000, deleted: false }],
      purchases: [
        purchase('b', '2026-12-20', 'dec-18', 6000),
        purchase('a', '2026-12-13', 'dec-4', 12000),
      ],
    });
    // $150 in: Dec 13 uses $120, Dec 20 uses $30 then $30 over.
    expect(Object.fromEntries(result)).toEqual({ 'dec-18': 3000 });
  });

  it('ignores regular allowances, deleted rows, and deleted mini budgets', () => {
    const result = overspendMiniBudgets({
      payPeriods,
      allowances: [food, { ...xmas, id: 'gone', deleted: true }],
      funding: [],
      purchases: [
        { ...purchase('a', '2026-12-13', 'dec-4', 500), allowanceId: 'food' },
        { ...purchase('b', '2026-12-13', 'dec-4', 500), allowanceId: 'gone' },
        { ...purchase('c', '2026-12-13', 'dec-4', 500), deleted: true },
      ],
    });
    expect(result.size).toBe(0);
  });

  it('does not count deleted funding as money in', () => {
    const result = overspendMiniBudgets({
      payPeriods,
      allowances: [xmas],
      funding: [{ ...source, allowanceId: 'xmas', amountCents: 10000, deleted: true }],
      purchases: [purchase('a', '2026-12-13', 'dec-4', 2500)],
    });
    expect(result.get('dec-4')).toBe(2500);
  });
});

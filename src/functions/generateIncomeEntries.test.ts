import { describe, expect, it } from 'vitest';
import type { IncomeSource } from '../data/schemas';
import { generateIncomeEntries } from './generateIncomeEntries';

const paycheck: IncomeSource = {
  id: 'pay',
  name: 'Paycheck',
  source: 'paycheck',
  amountCents: 320000,
  schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
  endDate: null,
  notes: '',
  active: true,
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const periods = [
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-16' },
  { id: 'p2', startDate: '2026-12-17', endDate: '2026-12-31' },
];

describe('generateIncomeEntries', () => {
  it('puts a paycheck on each payday, even a moved one', () => {
    expect(generateIncomeEntries(paycheck, periods, [])).toEqual([
      expect.objectContaining({
        id: 'pay_2026-12-04',
        date: '2026-12-04',
        periodId: 'p1',
        expectedCents: 320000,
      }),
      expect.objectContaining({ id: 'pay_2026-12-17', date: '2026-12-17', periodId: 'p2' }),
    ]);
  });

  it('skips periods that already have (or deleted) their paycheck', () => {
    const existing = [{ id: 'pay_2026-12-18', sourceId: 'pay', periodId: 'p2' }];
    expect(
      generateIncomeEntries(paycheck, periods, existing).map((entry) => entry.periodId),
    ).toEqual(['p1']);
  });

  it('follows the schedule for other income', () => {
    const market: IncomeSource = {
      ...paycheck,
      id: 'market',
      source: 'market',
      schedule: { kind: 'monthlyOnWeekday', weekday: 6, week: 2 },
    };
    expect(generateIncomeEntries(market, periods, [])).toEqual([
      expect.objectContaining({ id: 'market_2026-12-12', date: '2026-12-12', periodId: 'p1' }),
    ]);
  });

  it('makes nothing for a paused source', () => {
    expect(generateIncomeEntries({ ...paycheck, active: false }, periods, [])).toEqual([]);
  });
});

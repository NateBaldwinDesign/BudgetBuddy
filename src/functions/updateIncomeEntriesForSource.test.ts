import { describe, expect, it } from 'vitest';
import type { IncomeEntry, IncomeSource } from '../data/schemas';
import { updateIncomeEntriesForSource } from './updateIncomeEntriesForSource';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const market: IncomeSource = {
  ...meta,
  id: 'market',
  name: 'Market',
  source: 'market',
  amountCents: 10000,
  schedule: { kind: 'monthlyOnDay', day: 10 },
  endDate: null,
  notes: '',
  active: true,
};
const periods = [
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'p2', startDate: '2026-12-18', endDate: '2027-01-14' },
];
const entry = (date: string, periodId: string, extra: Partial<IncomeEntry> = {}): IncomeEntry => ({
  ...meta,
  id: `market_${date}`,
  sourceId: 'market',
  source: 'market',
  name: 'Market',
  date,
  periodId,
  expectedCents: 10000,
  actualCents: null,
  isReceived: false,
  notes: '',
  ...extra,
});

describe('updateIncomeEntriesForSource', () => {
  it('updates the amount on future payments unless one was changed by hand', () => {
    const entries = [entry('2026-12-10', 'p1'), entry('2027-01-10', 'p2', { expectedCents: 5000 })];
    const result = updateIncomeEntriesForSource(
      market,
      { ...market, amountCents: 12000 },
      periods,
      entries,
      '2026-12-05',
    );
    expect(result.remove).toEqual([]);
    expect(result.save).toEqual([
      expect.objectContaining({ id: 'market_2026-12-10', expectedCents: 12000 }),
    ]);
  });

  it('removes future payments that no longer fit the schedule, keeping received ones', () => {
    const entries = [entry('2026-12-10', 'p1', { isReceived: true }), entry('2027-01-10', 'p2')];
    const result = updateIncomeEntriesForSource(
      market,
      { ...market, schedule: { kind: 'monthlyOnDay', day: 12 } },
      periods,
      entries,
      '2026-12-05',
    );
    expect(result).toEqual({ save: [], remove: ['market_2027-01-10'] });
  });

  it('removes every future payment when the source is deleted', () => {
    const result = updateIncomeEntriesForSource(
      market,
      { ...market, deleted: true },
      periods,
      [entry('2026-12-10', 'p1'), entry('2026-11-10', 'p0')],
      '2026-12-05',
    );
    expect(result.remove).toEqual(['market_2026-12-10']);
  });

  it('brings back a payment only when the schedule changes back to its date', () => {
    const removed = [entry('2026-12-10', 'p1', { deleted: true })];
    const renamed = { ...market, name: 'Saturday market' };
    expect(
      updateIncomeEntriesForSource(market, renamed, periods, removed, '2026-12-05').save,
    ).toEqual([]);
    const moved = { ...market, schedule: { kind: 'monthlyOnDay', day: 12 } } as const;
    expect(
      updateIncomeEntriesForSource(moved, market, periods, removed, '2026-12-05').save,
    ).toEqual([expect.objectContaining({ id: 'market_2026-12-10', deleted: false })]);
  });
});

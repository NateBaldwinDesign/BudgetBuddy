import { describe, expect, it } from 'vitest';
import type { BillOccurrence } from '../data/schemas';
import type { ScheduledItem } from './generateOccurrences';
import { regenerateFutureOccurrences } from './regenerateFutureOccurrences';

const item: ScheduledItem = {
  id: 'net',
  kind: 'bill',
  name: 'Internet',
  categoryId: 'cat-internet',
  amountCents: 7500,
  schedule: { kind: 'monthlyOnDay', day: 10 },
  endDate: null,
  active: true,
  deleted: false,
};
const periods = [
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'p3', startDate: '2027-01-01', endDate: '2027-01-14' },
  { id: 'p4', startDate: '2027-01-15', endDate: '2027-01-28' },
];
const occurrence = (dueDate: string, extra: Partial<BillOccurrence> = {}): BillOccurrence => ({
  id: `net_${dueDate}`,
  itemId: 'net',
  itemKind: 'bill',
  name: 'Internet',
  categoryId: 'cat-internet',
  dueDate,
  originalDueDate: dueDate,
  periodId: dueDate < '2026-12-18' ? 'p1' : 'p3',
  plannedAmountCents: 7500,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  plannedPayoff: false,
  notes: '',
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  ...extra,
});
const today = '2026-12-05';

describe('regenerateFutureOccurrences', () => {
  it('moves future unpaid bills to the new schedule', () => {
    const next = { ...item, schedule: { kind: 'monthlyOnDay' as const, day: 20 } };
    const result = regenerateFutureOccurrences(
      item,
      next,
      periods,
      [occurrence('2026-12-10'), occurrence('2027-01-10')],
      today,
    );
    expect(result.remove).toEqual(['net_2026-12-10', 'net_2027-01-10']);
    expect(result.add.map((draft) => [draft.dueDate, draft.periodId])).toEqual([
      ['2026-12-20', 'p2'],
      ['2027-01-20', 'p4'],
    ]);
  });

  it('keeps paid, moved, locked, and past bills exactly as they are', () => {
    const next = {
      ...item,
      amountCents: 8000,
      schedule: { kind: 'monthlyOnDay' as const, day: 20 },
    };
    const kept = [
      occurrence('2026-12-01'),
      occurrence('2026-12-10', { isPaid: true }),
      occurrence('2027-01-10', { dueDate: '2027-01-12' }),
    ];
    const result = regenerateFutureOccurrences(item, next, periods, kept, today);
    expect(result.remove).toEqual([]);
    expect(result.save).toEqual([]);
    const locked = occurrence('2026-12-10', { locked: true });
    expect(regenerateFutureOccurrences(item, next, periods, [locked], today).remove).toEqual([]);
  });

  it('updates name, category, and amount, but keeps an amount changed by hand', () => {
    const next = { ...item, name: 'Fiber', categoryId: 'cat-home', amountCents: 8000 };
    const result = regenerateFutureOccurrences(
      item,
      next,
      periods,
      [occurrence('2026-12-10'), occurrence('2027-01-10', { plannedAmountCents: 9900 })],
      today,
    );
    expect(result.save).toEqual([
      expect.objectContaining({
        id: 'net_2026-12-10',
        name: 'Fiber',
        categoryId: 'cat-home',
        plannedAmountCents: 8000,
      }),
      expect.objectContaining({ id: 'net_2027-01-10', name: 'Fiber', plannedAmountCents: 9900 }),
    ]);
    expect(result.add).toEqual([]);
  });

  it('removes all future unpaid bills when the bill is deleted', () => {
    const result = regenerateFutureOccurrences(
      item,
      { ...item, deleted: true },
      periods,
      [
        occurrence('2026-12-01'),
        occurrence('2026-12-10'),
        occurrence('2027-01-10', { dueDate: '2027-01-12', locked: true }),
        occurrence('2027-01-10', { id: 'paid', isPaid: true }),
      ],
      today,
    );
    expect(result.remove).toEqual(['net_2026-12-10', 'net_2027-01-10']);
  });
});

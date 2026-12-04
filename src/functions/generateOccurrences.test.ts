import { describe, expect, it } from 'vitest';
import type { Bill } from '../data/schemas';
import { generateOccurrences, toScheduledItem } from './generateOccurrences';

const internet: Bill = {
  id: 'net',
  name: 'Internet',
  type: 'bill',
  categoryId: 'cat-internet',
  amountKind: 'fixed',
  amountCents: 7500,
  autoPay: true,
  graceDays: 5,
  schedule: { kind: 'monthlyOnDay', day: 10 },
  endDate: null,
  notes: '',
  active: true,
  paymentUrl: '',
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const periods = [
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'p3', startDate: '2027-01-01', endDate: '2027-01-14' },
  { id: 'p4', startDate: '2027-01-15', endDate: '2027-01-28' },
  { id: 'p5', startDate: '2027-01-29', endDate: '2027-02-11' },
];

describe('generateOccurrences', () => {
  it('adds each due date in the pay period that contains it', () => {
    expect(generateOccurrences(toScheduledItem(internet), periods, [])).toEqual([
      {
        id: 'net_2026-12-10',
        itemId: 'net',
        itemKind: 'bill',
        name: 'Internet',
        categoryId: 'cat-internet',
        dueDate: '2026-12-10',
        originalDueDate: '2026-12-10',
        periodId: 'p1',
        plannedAmountCents: 7500,
      },
      expect.objectContaining({ id: 'net_2027-01-10', periodId: 'p3' }),
      expect.objectContaining({ id: 'net_2027-02-10', periodId: 'p5' }),
    ]);
  });

  it('makes no duplicates when run twice', () => {
    const first = generateOccurrences(toScheduledItem(internet), periods, []);
    const existing = first.map((draft) => ({ ...draft, deleted: false }));
    expect(generateOccurrences(toScheduledItem(internet), periods, existing)).toEqual([]);
  });

  it('only adds dates after the latest one already planned, so a kept old schedule never doubles up', () => {
    const existing = [
      { id: 'net_2026-12-12', itemId: 'net', originalDueDate: '2026-12-12', deleted: false },
      { id: 'net_2027-01-12', itemId: 'net', originalDueDate: '2027-01-12', deleted: true },
    ];
    expect(
      generateOccurrences(toScheduledItem(internet), periods, existing).map((d) => d.dueDate),
    ).toEqual(['2027-02-10']);
  });

  it('adds nothing for a removed or paused bill', () => {
    expect(
      generateOccurrences(toScheduledItem({ ...internet, active: false }), periods, []),
    ).toEqual([]);
    expect(
      generateOccurrences(toScheduledItem({ ...internet, deleted: true }), periods, []),
    ).toEqual([]);
  });

  it('respects an end date and a one-time planned expense', () => {
    const ending = toScheduledItem({ ...internet, endDate: '2027-01-01' });
    expect(generateOccurrences(ending, periods, []).map((d) => d.dueDate)).toEqual(['2026-12-10']);
    const gifts = toScheduledItem({
      ...internet,
      id: 'gifts',
      type: 'plannedExpense',
      schedule: { kind: 'once', date: '2026-12-20' },
    });
    expect(generateOccurrences(gifts, periods, []).map((d) => d.periodId)).toEqual(['p2']);
  });

  it('uses a debt’s planned payment as the amount', () => {
    const car = {
      ...internet,
      id: 'car',
      balanceCents: 1_000_000,
      aprPercent: 6,
      minimumPaymentCents: 30_000,
      plannedPaymentCents: 40_000,
    };
    expect(generateOccurrences(toScheduledItem(car), periods, [])[0]).toEqual(
      expect.objectContaining({ itemKind: 'debt', plannedAmountCents: 40_000 }),
    );
  });
});

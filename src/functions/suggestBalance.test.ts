import { describe, expect, it } from 'vitest';
import { listAllowedPeriods } from './listAllowedPeriods';
import { addDays } from './plainDate';
import { suggestBalance, type BalanceItem } from './suggestBalance';

const periods = [
  { id: 'p0', startDate: '2026-11-20', endDate: '2026-12-03' },
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'p3', startDate: '2027-01-01', endDate: '2027-01-14' },
  { id: 'p4', startDate: '2027-01-15', endDate: '2027-01-28' },
  { id: 'p5', startDate: '2027-01-29', endDate: '2027-02-11' },
  { id: 'p6', startDate: '2027-02-12', endDate: '2027-02-25' },
  { id: 'p7', startDate: '2027-02-26', endDate: '2027-03-11' },
];
const TODAY = '2026-12-05';
const item = (
  id: string,
  amountCents: number,
  dueDate: string,
  periodId: string,
  extra: Partial<BalanceItem> = {},
): BalanceItem => ({
  id,
  name: id,
  amountCents,
  dueDate,
  periodId,
  graceDays: 0,
  isFixed: false,
  ...extra,
});

const SAMPLE = [
  item('Mortgage', 150000, '2027-01-01', 'p3'),
  item('Car', 40000, '2027-01-05', 'p3'),
  item('Phone', 34100, '2026-12-18', 'p2'),
  item('Internet', 7500, '2026-12-20', 'p2'),
  item('Insurance', 20000, '2027-01-20', 'p4'),
  item('Water', 6000, '2027-01-16', 'p4'),
];
const spread = (totals: { totalCents: number }[]) =>
  Math.max(...totals.map((t) => t.totalCents)) - Math.min(...totals.map((t) => t.totalCents));

describe('suggestBalance', () => {
  it('shows totals for this paycheck and the next 5 (about 3 months)', () => {
    const { before } = suggestBalance({ items: SAMPLE, periods, today: TODAY, windowSize: 2 });
    expect(before).toEqual([
      { periodId: 'p1', startDate: '2026-12-04', totalCents: 0 },
      { periodId: 'p2', startDate: '2026-12-18', totalCents: 41600 },
      { periodId: 'p3', startDate: '2027-01-01', totalCents: 190000 },
      { periodId: 'p4', startDate: '2027-01-15', totalCents: 26000 },
      { periodId: 'p5', startDate: '2027-01-29', totalCents: 0 },
      { periodId: 'p6', startDate: '2027-02-12', totalCents: 0 },
    ]);
  });

  it('lets a light paycheck take bills from paychecks further out', () => {
    const items = [
      item('Early', 100000, '2026-12-10', 'p1'),
      item('Mid', 100000, '2026-12-25', 'p2'),
      item('New year', 100000, '2027-01-05', 'p3'),
      item('Light', 20000, '2027-01-20', 'p4'),
      item('Rent', 90000, '2027-02-01', 'p5'),
      item('Car', 90000, '2027-02-02', 'p5'),
      item('Card', 100000, '2027-02-14', 'p6'),
    ];
    const { moves } = suggestBalance({ items, periods, today: TODAY, windowSize: 2 });
    expect(moves).toContainEqual(expect.objectContaining({ fromPeriodId: 'p5', toPeriodId: 'p4' }));
  });

  it('suggests moves that make paycheck totals more even', () => {
    const { before, after, moves } = suggestBalance({
      items: SAMPLE,
      periods,
      today: TODAY,
      windowSize: 2,
    });
    expect(moves.length).toBeGreaterThan(0);
    expect(spread(after)).toBeLessThan(spread(before));
    const sum = (totals: { totalCents: number }[]) => totals.reduce((s, t) => s + t.totalCents, 0);
    expect(sum(after)).toBe(sum(before));
  });

  it('describes each move with where it comes from and when it is due', () => {
    const { moves } = suggestBalance({ items: SAMPLE, periods, today: TODAY, windowSize: 2 });
    const mortgage = moves.find((move) => move.itemId === 'Mortgage');
    expect(mortgage).toMatchObject({
      name: 'Mortgage',
      amountCents: 150000,
      fromPeriodId: 'p3',
      dueDate: '2027-01-01',
      payBy: '2027-01-01',
    });
  });

  it('never moves paid or locked bills, but counts them', () => {
    const items = [
      item('Locked', 100000, '2027-01-05', 'p3', { isFixed: true }),
      item('Small', 1000, '2026-12-20', 'p2'),
    ];
    const { moves, before } = suggestBalance({ items, periods, today: TODAY, windowSize: 2 });
    expect(moves.map((move) => move.itemId)).not.toContain('Locked');
    expect(before.find((total) => total.periodId === 'p3')?.totalCents).toBe(100000);
  });

  it('says nothing needs moving when already balanced', () => {
    const items = [item('A', 5000, '2026-12-10', 'p1'), item('B', 5000, '2026-12-20', 'p2')];
    const items4 = [
      ...items,
      item('C', 5000, '2027-01-05', 'p3'),
      item('D', 5000, '2027-01-20', 'p4'),
    ];
    expect(suggestBalance({ items: items4, periods, today: TODAY, windowSize: 2 }).moves).toEqual(
      [],
    );
  });

  it('never uses a paycheck that has already ended', () => {
    const { before, moves } = suggestBalance({
      items: SAMPLE,
      periods,
      today: '2026-12-20',
      windowSize: 2,
    });
    expect(before.map((total) => total.periodId)).toEqual(['p2', 'p3', 'p4', 'p5', 'p6', 'p7']);
    expect(moves.map((move) => move.toPeriodId)).not.toContain('p1');
  });

  it('gives the same answer for the same bills in any order', () => {
    const first = suggestBalance({ items: SAMPLE, periods, today: TODAY, windowSize: 2 });
    const second = suggestBalance({
      items: [...SAMPLE].reverse(),
      periods,
      today: TODAY,
      windowSize: 2,
    });
    expect(second).toEqual(first);
  });

  it('never suggests paying after the due date and grace period, or more than 2 paychecks early', () => {
    let seed = 42;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let run = 0; run < 200; run += 1) {
      const items = Array.from({ length: 3 + Math.floor(random() * 10) }, (_, index) => {
        const dueDate = addDays('2026-12-04', Math.floor(random() * 56));
        const periodId = periods.find((p) => p.startDate <= dueDate && dueDate <= p.endDate)?.id;
        return item(
          `bill-${index}`,
          1000 + Math.floor(random() * 200000),
          dueDate,
          periodId ?? 'p1',
          {
            graceDays: Math.floor(random() * 15),
            isFixed: random() < 0.2,
          },
        );
      });
      const { moves } = suggestBalance({ items, periods, today: TODAY, windowSize: 2 });
      for (const move of moves) {
        const moved = items.find((candidate) => candidate.id === move.itemId);
        if (!moved) throw new Error('unknown move');
        expect(moved.isFixed).toBe(false);
        const target = periods.find((p) => p.id === move.toPeriodId);
        expect(target && target.startDate <= addDays(moved.dueDate, moved.graceDays)).toBe(true);
        expect(listAllowedPeriods(moved, periods, { today: TODAY, windowSize: 2 })).toContain(
          move.toPeriodId,
        );
      }
    }
  });

  it('can balance just the chosen paychecks, leaving the others alone', () => {
    const { before, after, moves } = suggestBalance({
      items: SAMPLE,
      periods,
      today: TODAY,
      windowSize: 2,
      periodIds: new Set(['p2', 'p3']),
    });
    expect(before.map((total) => total.periodId)).toEqual(['p2', 'p3']);
    expect(moves.length).toBeGreaterThan(0);
    for (const move of moves) {
      expect(['p2', 'p3']).toContain(move.fromPeriodId);
      expect(['p2', 'p3']).toContain(move.toPeriodId);
    }
    expect(spread(after)).toBeLessThan(spread(before));
    const total = (list: { totalCents: number }[]) =>
      list.reduce((sum, entry) => sum + entry.totalCents, 0);
    expect(total(after)).toBe(total(before));
  });

  it('still limits how early a bill can move when paychecks in between are left out', () => {
    const items = [item('Far', 100000, '2027-01-29', 'p5')];
    const { moves } = suggestBalance({
      items,
      periods,
      today: TODAY,
      windowSize: 2,
      periodIds: new Set(['p1', 'p5']),
    });
    expect(moves).toEqual([]);
  });
});

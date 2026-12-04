import { describe, expect, it } from 'vitest';
import { needsBalancingSoon } from './needsBalancingSoon';
import type { BalanceMove, BalanceSuggestion } from './suggestBalance';

const before = ['p0', 'p1', 'p2', 'p3', 'p4'].map((periodId, index) => ({
  periodId,
  startDate: `2027-01-${String(index * 2 + 1).padStart(2, '0')}`,
  totalCents: 1000,
}));
const move = (fromPeriodId: string, toPeriodId: string): BalanceMove => ({
  itemId: 'bill',
  name: 'Bill',
  amountCents: 1000,
  fromPeriodId,
  toPeriodId,
  dueDate: '2027-01-10',
  payBy: '2027-01-10',
});
const suggestion = (moves: BalanceMove[]): BalanceSuggestion => ({ moves, before, after: before });

describe('needsBalancingSoon', () => {
  it('is true when a paycheck two away could be evened out', () => {
    expect(needsBalancingSoon(suggestion([move('p2', 'p1')]))).toBe(true);
  });

  it('is true when a bill could move into a paycheck coming up soon', () => {
    expect(needsBalancingSoon(suggestion([move('p3', 'p2')]))).toBe(true);
  });

  it('waits when the only uneven paychecks are further out', () => {
    expect(needsBalancingSoon(suggestion([move('p4', 'p3')]))).toBe(false);
  });

  it('is false when nothing can be moved', () => {
    expect(needsBalancingSoon(suggestion([]))).toBe(false);
  });
});

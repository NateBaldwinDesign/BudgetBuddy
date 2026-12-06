import { describe, expect, it } from 'vitest';
import { listUpcoming } from './listUpcoming';

const row = (id: string, dueDate: string, isPaid = false) => ({ id, dueDate, isPaid });
const rows = [
  row('later', '2026-12-20'),
  row('today', '2026-12-10'),
  row('paid', '2026-12-11', true),
  row('week', '2026-12-17'),
  row('past', '2026-12-09'),
  row('far', '2026-12-25'),
];

describe('listUpcoming', () => {
  it('lists unpaid bills due from today through the next 7 days, soonest first', () => {
    expect(listUpcoming(rows, '2026-12-10', 7).map((item) => item.id)).toEqual(['today', 'week']);
  });
  it('still lists bills planned to be paid off (the payoff is only a label)', () => {
    const planned = { ...row('card', '2026-12-11'), plannedPayoff: true };
    expect(listUpcoming([planned], '2026-12-10', 7)).toEqual([planned]);
  });
  it('can look 14 days ahead', () => {
    expect(listUpcoming(rows, '2026-12-10', 14).map((item) => item.id)).toEqual([
      'today',
      'week',
      'later',
    ]);
  });
});

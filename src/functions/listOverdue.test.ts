import { describe, expect, it } from 'vitest';
import { listOverdue } from './listOverdue';

const row = (id: string, itemId: string, dueDate: string, isPaid = false) => ({
  id,
  itemId,
  dueDate,
  isPaid,
});

describe('listOverdue', () => {
  const graceDays = { water: 5, phone: 0 };

  it('lists unpaid bills past their due date, oldest first, and whether the grace period is over', () => {
    const result = listOverdue(
      [
        row('w', 'water', '2026-12-08'),
        row('p', 'phone', '2026-12-01'),
        row('paid', 'phone', '2026-12-02', true),
        row('due-today', 'phone', '2026-12-10'),
      ],
      '2026-12-10',
      graceDays,
    );
    expect(result).toEqual([
      { occurrence: row('p', 'phone', '2026-12-01'), payBy: '2026-12-01', isPastGrace: true },
      { occurrence: row('w', 'water', '2026-12-08'), payBy: '2026-12-13', isPastGrace: false },
    ]);
  });

  it('still lists bills planned to be paid off (the payoff is only a label)', () => {
    const planned = { ...row('card', 'phone', '2026-12-01'), plannedPayoff: true };
    expect(listOverdue([planned], '2026-12-10', graceDays)).toHaveLength(1);
  });

  it('counts the last grace day as still safe', () => {
    const [item] = listOverdue([row('w', 'water', '2026-12-05')], '2026-12-10', graceDays);
    expect(item?.isPastGrace).toBe(false);
  });

  it('treats unknown items as having no grace period', () => {
    const [item] = listOverdue([row('x', 'gone', '2026-12-09')], '2026-12-10', graceDays);
    expect(item?.isPastGrace).toBe(true);
  });
});

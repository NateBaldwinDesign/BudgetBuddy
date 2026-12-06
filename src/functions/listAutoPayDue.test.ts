import { describe, expect, it } from 'vitest';
import { listAutoPayDue, PAID_BY_UNDONE } from './listAutoPayDue';

const row = (id: string, dueDate: string, extra: Record<string, unknown> = {}) => ({
  id,
  itemId: 'net',
  dueDate,
  isPaid: false,
  paidBy: null as string | null,
  deleted: false,
  ...extra,
});
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe('listAutoPayDue', () => {
  it('picks unpaid auto-pay bills due today or earlier', () => {
    const rows = [row('due', '2026-12-05'), row('past', '2026-12-01'), row('later', '2026-12-06')];
    expect(ids(listAutoPayDue(rows, new Set(['net']), '2026-12-05'))).toEqual(['due', 'past']);
  });

  it('skips bills that are not auto-pay, already paid, deleted, or had auto-pay undone', () => {
    const rows = [
      row('manual', '2026-12-01', { itemId: 'phone' }),
      row('paid', '2026-12-01', { isPaid: true, paidBy: 'auto' }),
      row('deleted', '2026-12-01', { deleted: true }),
      row('undone', '2026-12-01', { paidBy: PAID_BY_UNDONE }),
    ];
    expect(listAutoPayDue(rows, new Set(['net']), '2026-12-05')).toEqual([]);
  });

  it('still pays an auto-pay bill planned to be paid off (the payoff is only a label)', () => {
    const payoff = row('payoff', '2026-12-01', { plannedPayoff: true });
    expect(listAutoPayDue([payoff], new Set(['net']), '2026-12-05')).toEqual([payoff]);
  });
});

import { describe, expect, it } from 'vitest';
import { listMoveTargets } from './listMoveTargets';

const periods = [
  { id: 'p2', startDate: '2025-01-15', endDate: '2025-01-28' },
  { id: 'p1', startDate: '2025-01-01', endDate: '2025-01-14' },
  { id: 'p3', startDate: '2025-01-29', endDate: '2025-02-11' },
];

describe('listMoveTargets', () => {
  it('given a bill in a middle paycheck, expect the paychecks before and after it', () => {
    const targets = listMoveTargets({ periodId: 'p2', dueDate: '2025-02-01' }, 0, periods);
    expect(targets.previous).toEqual({ period: periods[1], isLate: false });
    expect(targets.next).toEqual({ period: periods[2], isLate: false });
  });

  it('given the next paycheck starts after the due date plus grace days, expect it marked late', () => {
    const targets = listMoveTargets({ periodId: 'p2', dueDate: '2025-01-20' }, 5, periods);
    expect(targets.next?.isLate).toBe(true);
  });

  it('given grace days that reach the next paycheck, expect it not late', () => {
    const targets = listMoveTargets({ periodId: 'p2', dueDate: '2025-01-20' }, 9, periods);
    expect(targets.next?.isLate).toBe(false);
  });

  it('given the first or last paycheck, expect no target on that side', () => {
    expect(listMoveTargets({ periodId: 'p1', dueDate: '2025-01-05' }, 0, periods).previous).toBe(
      null,
    );
    expect(listMoveTargets({ periodId: 'p3', dueDate: '2025-02-05' }, 0, periods).next).toBe(null);
  });

  it('given an unknown paycheck, expect no targets', () => {
    expect(listMoveTargets({ periodId: 'gone', dueDate: '2025-01-05' }, 0, periods)).toEqual({
      previous: null,
      next: null,
    });
  });
});

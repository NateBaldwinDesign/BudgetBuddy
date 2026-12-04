import { describe, expect, it } from 'vitest';
import { findPeriodsNeedingDecision } from './findPeriodsNeedingDecision';

const period = (id: string, startDate: string, endDate: string, extra = {}) => ({
  id,
  startDate,
  endDate,
  leftoverChoice: null,
  deleted: false,
  ...extra,
});

describe('findPeriodsNeedingDecision', () => {
  it('lists ended periods without a leftover choice, oldest first', () => {
    const periods = [
      period('c', '2026-12-18', '2026-12-31'),
      period('a', '2026-11-20', '2026-12-03'),
      period('b', '2026-12-04', '2026-12-17'),
    ];
    expect(findPeriodsNeedingDecision(periods, '2026-12-20').map((found) => found.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('skips periods already decided (on either phone) or deleted', () => {
    const periods = [
      period('a', '2026-11-20', '2026-12-03', { leftoverChoice: 'rolled' }),
      period('b', '2026-12-04', '2026-12-17', { deleted: true }),
    ];
    expect(findPeriodsNeedingDecision(periods, '2026-12-20')).toEqual([]);
  });

  it('waits until the last day of the period is over', () => {
    expect(
      findPeriodsNeedingDecision([period('b', '2026-12-04', '2026-12-17')], '2026-12-17'),
    ).toEqual([]);
  });
});

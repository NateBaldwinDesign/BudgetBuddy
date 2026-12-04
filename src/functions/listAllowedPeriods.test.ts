import { describe, expect, it } from 'vitest';
import { listAllowedPeriods } from './listAllowedPeriods';

const periods = [
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'p3', startDate: '2027-01-01', endDate: '2027-01-14' },
  { id: 'p4', startDate: '2027-01-15', endDate: '2027-01-28' },
];
const options = { today: '2026-12-05', windowSize: 2 };

describe('listAllowedPeriods', () => {
  it('allows the due-date paycheck and up to 2 before it', () => {
    expect(listAllowedPeriods({ dueDate: '2027-01-20', graceDays: 0 }, periods, options)).toEqual([
      'p2',
      'p3',
      'p4',
    ]);
  });

  it('allows a later paycheck that still starts inside the grace period', () => {
    expect(listAllowedPeriods({ dueDate: '2026-12-30', graceDays: 3 }, periods, options)).toEqual([
      'p1',
      'p2',
      'p3',
    ]);
  });

  it('never allows a paycheck that has already ended', () => {
    expect(
      listAllowedPeriods({ dueDate: '2027-01-05', graceDays: 0 }, periods, {
        ...options,
        today: '2026-12-20',
      }),
    ).toEqual(['p2', 'p3']);
  });

  it('respects a smaller balancing window', () => {
    expect(
      listAllowedPeriods({ dueDate: '2027-01-20', graceDays: 0 }, periods, {
        ...options,
        windowSize: 0,
      }),
    ).toEqual(['p4']);
  });
});

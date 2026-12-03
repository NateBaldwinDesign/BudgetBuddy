import { describe, expect, it } from 'vitest';
import { generatePayPeriods } from './generatePayPeriods';

const base = { anchorPayday: '2026-12-04', lengthDays: 14, horizonDays: 30 };

describe('generatePayPeriods', () => {
  it('starts at the anchor payday when it is still ahead', () => {
    expect(generatePayPeriods({ ...base, existing: [], today: '2026-11-20' })).toEqual([
      { id: 'pay-2026-12-04', startDate: '2026-12-04', endDate: '2026-12-17' },
      { id: 'pay-2026-12-18', startDate: '2026-12-18', endDate: '2026-12-31' },
    ]);
  });

  it('starts with the period that contains today', () => {
    const periods = generatePayPeriods({ ...base, existing: [], today: '2026-12-20' });
    expect(periods[0]).toEqual({
      id: 'pay-2026-12-18',
      startDate: '2026-12-18',
      endDate: '2026-12-31',
    });
  });

  it('continues after the last period, even when its dates were edited', () => {
    const existing = [
      { id: 'pay-2026-12-04', startDate: '2026-12-03', endDate: '2026-12-16', deleted: false },
    ];
    expect(generatePayPeriods({ ...base, existing, today: '2026-12-05', horizonDays: 14 })).toEqual(
      [{ id: 'pay-2026-12-17', startDate: '2026-12-17', endDate: '2026-12-30' }],
    );
  });

  it('never brings back a deleted period', () => {
    const existing = [
      { id: 'pay-2026-12-04', startDate: '2026-12-04', endDate: '2026-12-17', deleted: false },
      { id: 'pay-2026-12-18', startDate: '2026-12-18', endDate: '2026-12-31', deleted: true },
    ];
    const ids = generatePayPeriods({ ...base, existing, today: '2026-12-05' }).map((p) => p.id);
    expect(ids).not.toContain('pay-2026-12-18');
  });
});

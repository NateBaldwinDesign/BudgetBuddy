import { describe, expect, it } from 'vitest';
import { applyPayCalendar } from './applyPayCalendar';

const periods = [
  { id: 'pay-2026-12-04', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'pay-2026-12-18', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'pay-2027-01-01', startDate: '2027-01-01', endDate: '2027-01-14' },
];

describe('applyPayCalendar', () => {
  it('replaces future paydays and keeps the current one', () => {
    expect(
      applyPayCalendar(periods, ['2026-12-04', '2026-12-17', '2027-01-03'], '2026-12-10'),
    ).toEqual({
      save: [
        { id: 'pay-2026-12-04', startDate: '2026-12-04', endDate: '2026-12-16' },
        { id: 'pay-2026-12-17', startDate: '2026-12-17', endDate: '2027-01-02' },
        { id: 'pay-2027-01-03', startDate: '2027-01-03', endDate: '2027-01-16' },
      ],
      remove: [periods[1], periods[2]],
      skippedDates: ['2026-12-04'],
    });
  });

  it('reuses a period when its date is unchanged', () => {
    const { save, remove } = applyPayCalendar(periods, ['2026-12-18'], '2026-12-10');
    expect(save.map((period) => period.id)).toEqual(['pay-2026-12-04', 'pay-2026-12-18']);
    expect(remove).toEqual([periods[2]]);
  });

  it('changes nothing when every date has passed', () => {
    expect(applyPayCalendar(periods, ['2026-11-20'], '2026-12-10')).toEqual({
      save: [],
      remove: [],
      skippedDates: ['2026-11-20'],
    });
  });
});

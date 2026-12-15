import { describe, expect, it } from 'vitest';
import { applyPayCalendar } from './applyPayCalendar';

const periods = [
  { id: 'pay-2026-12-04', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'pay-2026-12-18', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'pay-2027-01-01', startDate: '2027-01-01', endDate: '2027-01-14' },
  { id: 'pay-2027-01-15', startDate: '2027-01-15', endDate: '2027-01-28' },
];

describe('applyPayCalendar', () => {
  it('keeps December intact when adding next year, without rewriting matching periods', () => {
    expect(
      applyPayCalendar(periods, ['2027-01-01', '2027-01-15', '2027-01-29'], '2026-12-14', 2027),
    ).toEqual({
      save: [{ id: 'pay-2027-01-29', startDate: '2027-01-29', endDate: '2027-02-11' }],
      remove: [],
      skippedDates: [],
      problems: [],
    });
  });

  it('blocks a missing first payday rather than extending a period outside the selected year', () => {
    const result = applyPayCalendar(periods, ['2027-01-15'], '2026-12-14', 2027);
    expect(result.problems.join(' ')).toMatch(/outside 2027/);
    expect(result.save).toEqual([]);
    expect(result.remove).toEqual([]);
  });

  it('only replaces unused dates in the selected year and keeps the following year', () => {
    const nextYear = {
      id: 'pay-2028-01-07',
      startDate: '2028-01-07',
      endDate: '2028-01-20',
    };
    const result = applyPayCalendar(
      [...periods, nextYear],
      ['2027-01-01', '2027-12-24'],
      '2026-12-14',
      2027,
    );
    expect(result.problems).toEqual([]);
    expect(result.remove).toEqual([periods[3]]);
    expect(result.save).toEqual([
      { ...periods[2], endDate: '2027-12-23' },
      { id: 'pay-2027-12-24', startDate: '2027-12-24', endDate: '2028-01-06' },
    ]);
  });

  it('blocks changing the current period boundary', () => {
    const result = applyPayCalendar(periods, ['2026-12-20'], '2026-12-14', 2026);
    expect(result.problems.join(' ')).toMatch(/current|past/);
    expect(result.save).toEqual([]);
    expect(result.remove).toEqual([]);
  });

  it('ignores pasted past dates without changing their periods', () => {
    expect(applyPayCalendar(periods, ['2026-12-04', '2026-12-18'], '2026-12-14', 2026)).toEqual({
      save: [],
      remove: [],
      skippedDates: ['2026-12-04'],
      problems: [],
    });
  });

  it.each([
    [['2027-01-01', '2028-01-01'], 2027],
    [['2027-02-30'], 2027],
    [[], 2027],
    [['2027-01-01'], 2025],
  ])('rejects invalid or out-of-year input without proposing writes: %j', (dates, year) => {
    const result = applyPayCalendar(periods, dates, '2026-12-14', year);
    expect(result.problems.length).toBeGreaterThan(0);
    expect(result.save).toEqual([]);
    expect(result.remove).toEqual([]);
  });

  it('reuses custom ids and treats a repeated calendar as a no-op', () => {
    const custom = [{ id: 'custom-period', startDate: '2027-01-01', endDate: '2027-01-14' }];
    expect(applyPayCalendar(custom, ['2027-01-01'], '2026-12-14', 2027)).toEqual({
      save: [],
      remove: [],
      skippedDates: [],
      problems: [],
    });
  });
});

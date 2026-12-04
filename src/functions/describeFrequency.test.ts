import { describe, expect, it } from 'vitest';
import { describeFrequency } from './describeFrequency';

describe('describeFrequency', () => {
  it('calls anything every two weeks or sooner "frequent"', () => {
    expect(
      describeFrequency({ kind: 'interval', every: 1, unit: 'week', startDate: '2026-01-02' }),
    ).toBe('frequent');
    expect(
      describeFrequency({ kind: 'interval', every: 14, unit: 'day', startDate: '2026-01-02' }),
    ).toBe('frequent');
  });

  it('treats longer intervals and monthly schedules as monthly', () => {
    expect(
      describeFrequency({ kind: 'interval', every: 4, unit: 'week', startDate: '2026-01-02' }),
    ).toBe('monthly');
    expect(describeFrequency({ kind: 'monthlyOnDay', day: 1 })).toBe('monthly');
    expect(describeFrequency({ kind: 'monthlyOnWeekday', weekday: 5, week: -1 })).toBe('monthly');
  });

  it('groups quarterly and yearly, and one-time', () => {
    expect(describeFrequency({ kind: 'everyFewMonths', months: 12, startDate: '2026-03-01' })).toBe(
      'everyFewMonths',
    );
    expect(describeFrequency({ kind: 'once', date: '2026-03-01' })).toBe('once');
  });
});

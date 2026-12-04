import { describe, expect, it } from 'vitest';
import { guessSchedulesFromHistory } from './guessSchedulesFromHistory';
import type { LegacyBillRow, LegacyPeriod } from './parseLegacyPeriodCsv';

const row = (company: string, date: string, amountCents = 1000, autoPay = true): LegacyBillRow => ({
  company,
  date,
  amountCents,
  autoPay,
  categoryName: 'Misc',
  isPaid: false,
});
const period = (...bills: LegacyBillRow[]): LegacyPeriod => ({
  title: '',
  payday: null,
  bills,
  limits: [],
  planned: [],
  locations: [],
  warnings: [],
});

describe('guessSchedulesFromHistory', () => {
  it('guesses monthly on the day it was due', () => {
    expect(guessSchedulesFromHistory([period(row('Internet', '2026-11-23'))])).toEqual([
      {
        key: 'internet|misc|0',
        name: 'Internet',
        categoryName: 'Misc',
        amountCents: 1000,
        amountKind: 'fixed',
        autoPay: true,
        schedule: { kind: 'monthlyOnDay', day: 23 },
      },
    ]);
  });

  it('uses the most common day across tabs', () => {
    const [bill] = guessSchedulesFromHistory([
      period(row('Phone', '2026-10-02')),
      period(row('Phone', '2026-11-03')),
      period(row('Phone', '2026-12-02')),
    ]);
    expect(bill?.schedule).toEqual({ kind: 'monthlyOnDay', day: 2 });
  });

  it('spots every-2-weeks bills', () => {
    const [bill] = guessSchedulesFromHistory([
      period(row('Church', '2026-11-20')),
      period(row('Church', '2026-12-04')),
    ]);
    expect(bill?.schedule).toEqual({
      kind: 'interval',
      every: 2,
      unit: 'week',
      startDate: '2026-12-04',
    });
  });

  it('marks changing amounts as estimated and uses the latest', () => {
    const [bill] = guessSchedulesFromHistory([
      period(row('Electric', '2026-10-18', 9000)),
      period(row('Electric', '2026-11-18', 12000)),
    ]);
    expect(bill).toEqual(expect.objectContaining({ amountKind: 'estimated', amountCents: 12000 }));
  });

  it('keeps two rows for the same company as two bills', () => {
    const bills = guessSchedulesFromHistory([
      period(row('Domain Host', '2026-11-28'), row('Domain Host', '2026-11-29')),
    ]);
    expect(bills.map((bill) => bill.name)).toEqual(['Domain Host', 'Domain Host (2)']);
  });

  it('ignores the same tab imported twice', () => {
    const tab = period(row('Church', '2026-11-20'));
    const [bill] = guessSchedulesFromHistory([tab, tab]);
    expect(bill?.schedule).toEqual({ kind: 'monthlyOnDay', day: 20 });
  });
});

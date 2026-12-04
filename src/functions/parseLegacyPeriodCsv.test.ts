import { describe, expect, it } from 'vitest';
import sample from '../../tests/fixtures/legacy-period.csv?raw';
import unlabeled from '../../tests/fixtures/legacy-period-unlabeled.csv?raw';
import { parseLegacyPeriodCsv } from './parseLegacyPeriodCsv';

describe('parseLegacyPeriodCsv', () => {
  const period = parseLegacyPeriodCsv(sample, '2026-12-04');

  it('reads the title', () => {
    expect(period.title).toBe('November 20 Paycheck');
  });

  it('reads each bill row with its date, auto-pay, and amount', () => {
    expect(period.bills[0]).toEqual({
      date: '2026-11-20',
      autoPay: false,
      amountCents: 20_000,
      company: 'Church',
      categoryName: 'Faith',
      isPaid: true,
    });
    expect(period.bills.find((bill) => bill.company === 'Streaming Co')?.autoPay).toBe(true);
  });

  it('keeps duplicate companies as separate rows', () => {
    expect(period.bills.filter((bill) => bill.company === 'Domain Host')).toHaveLength(2);
  });

  it('keeps odd category names for mapping later', () => {
    expect(period.bills.find((bill) => bill.company === 'App Store')?.categoryName).toBe(
      "Nate's ?",
    );
  });

  it('uses Misc when the category is blank', () => {
    expect(period.bills.find((bill) => bill.company === 'Small Fee')?.categoryName).toBe('Misc');
  });

  it('skips rows without an amount and says why', () => {
    expect(period.bills.some((bill) => bill.company === 'Missing Amount Co')).toBe(false);
    expect(period.warnings).toEqual(['Skipped “Missing Amount Co”: no amount']);
  });

  it('reads the spending sections as limits, ignoring the totals', () => {
    expect(period.limits).toEqual([
      { categoryName: 'Groceries', amountCents: 100_000 },
      { categoryName: 'Gas', amountCents: 20_000 },
      { categoryName: 'Household needs', amountCents: 40_000 },
    ]);
  });

  it('reads MISC rows as planned expenses', () => {
    expect(period.planned).toEqual([
      { name: 'Date night', categoryName: 'Entertainment', amountCents: 10_000, isPaid: false },
      { name: 'Thanksgiving', categoryName: 'Tradition', amountCents: 25_000, isPaid: false },
    ]);
  });

  it('reads Monies as money locations, skipping the total', () => {
    expect(period.locations).toEqual([
      { nickname: 'Checking', balanceCents: 250_000 },
      { nickname: 'Savings', balanceCents: 30_025 },
      { nickname: 'Venmo', balanceCents: 0 },
    ]);
  });

  it('places dates in the year closest to today', () => {
    expect(parseLegacyPeriodCsv(sample, '2027-01-10').bills[0]?.date).toBe('2026-11-20');
  });

  it('warns when the file isn’t a pay-period tab', () => {
    expect(parseLegacyPeriodCsv('hello,world', '2026-12-04').warnings).toEqual([
      'This doesn’t look like a pay-period tab',
    ]);
  });

  it('reads paid / not paid from TRUE and FALSE', () => {
    expect(period.bills.find((bill) => bill.company === 'Local Internet')?.isPaid).toBe(false);
    expect(period.bills.filter((bill) => bill.isPaid)).toHaveLength(5);
  });

  it('reads the paycheck date from the title', () => {
    expect(period.payday).toBe('2026-11-20');
    expect(parseLegacyPeriodCsv('"Nov 6, 2026Paycheck",,', '2026-12-04').payday).toBe('2026-11-06');
    expect(parseLegacyPeriodCsv('Budget,,', '2026-12-04').payday).toBeNull();
  });

  describe('a tab without section headings', () => {
    const older = parseLegacyPeriodCsv(unlabeled, '2026-12-04');

    it('reads check marks as paid and blanks as not paid', () => {
      expect(older.bills.map((bill) => bill.isPaid)).toEqual([true, false]);
    });

    it('reads rows followed by “What has been spent” as everyday spending', () => {
      expect(older.limits).toEqual([
        { categoryName: 'Groceries', amountCents: 100_000 },
        { categoryName: 'Gas', amountCents: 25_000 },
        { categoryName: 'Household needs', amountCents: 50_000 },
      ]);
    });

    it('reads the other undated rows as planned expenses, with paid status', () => {
      expect(older.planned).toEqual([
        { name: 'Feed Store', categoryName: 'Chicken Feed', amountCents: 25_000, isPaid: true },
        { name: 'Date night', categoryName: 'Entertainment', amountCents: 20_000, isPaid: false },
      ]);
      expect(older.warnings).toEqual([]);
      expect(older.payday).toBe('2026-10-22');
    });
  });
});

import { describe, expect, it } from 'vitest';
import { buildImportReview } from './buildImportReview';
import type { LegacyPeriod } from './parseLegacyPeriodCsv';

const period = (overrides: Partial<LegacyPeriod>): LegacyPeriod => ({
  title: 'Tab',
  payday: null,
  bills: [],
  limits: [],
  planned: [],
  locations: [],
  warnings: [],
  ...overrides,
});

const older = period({
  bills: [
    {
      date: '2026-11-05',
      autoPay: true,
      amountCents: 8000,
      company: 'Fiber Co',
      categoryName: 'Internet',
      isPaid: false,
    },
  ],
  limits: [{ categoryName: 'Groceries', amountCents: 90000 }],
  planned: [{ name: 'Old trip', categoryName: 'Misc', amountCents: 5000, isPaid: false }],
  locations: [{ nickname: 'Checking', balanceCents: 100 }],
  warnings: ['Skipped “X”: no amount'],
});
const newer = period({
  bills: [
    {
      date: '2026-12-05',
      autoPay: true,
      amountCents: 8000,
      company: 'Fiber Co',
      categoryName: 'Internet',
      isPaid: false,
    },
    {
      date: '2026-12-10',
      autoPay: false,
      amountCents: 2000,
      company: 'Gym',
      categoryName: 'Fitness',
      isPaid: false,
    },
  ],
  limits: [{ categoryName: 'Groceries', amountCents: 100000 }],
  planned: [{ name: 'Date night', categoryName: 'Misc', amountCents: 10000, isPaid: false }],
  locations: [{ nickname: 'Checking', balanceCents: 250000 }],
});

const categories = [
  { id: 'c-internet', name: 'Internet' },
  { id: 'c-groceries', name: 'Groceries' },
  { id: 'c-misc', name: 'Misc' },
];

describe('buildImportReview', () => {
  const review = buildImportReview({
    tabs: [
      { fileName: 'new.csv', period: newer },
      { fileName: 'old.csv', period: older },
    ],
    existingBillNames: ['gym'],
    existingLocationNicknames: ['Checking'],
    categories,
  });

  it('guesses bills from every tab and skips ones we already have', () => {
    expect(review.bills.map((bill) => [bill.name, bill.isSelected, bill.alreadyExists])).toEqual([
      ['Fiber Co', true, false],
      ['Gym', false, true],
    ]);
  });

  it('uses limits, planned items, and balances from the latest tab only', () => {
    expect(review.limits).toEqual([{ categoryName: 'Groceries', amountCents: 100000 }]);
    expect(review.planned).toEqual([
      { key: 'date night|misc|0', name: 'Date night', categoryName: 'Misc', amountCents: 10000 },
    ]);
    expect(review.locations).toEqual([
      { nickname: 'Checking', balanceCents: 250000, alreadyExists: true },
    ]);
  });

  it('lists category names that need matching', () => {
    expect(review.categoryMatches).toEqual({
      Internet: 'c-internet',
      Fitness: null,
      Groceries: 'c-groceries',
      Misc: 'c-misc',
    });
    expect(review.unknownCategoryNames).toEqual(['Fitness']);
  });

  it('labels warnings with the file they came from', () => {
    expect(review.warnings).toEqual(['old.csv: Skipped “X”: no amount']);
  });

  it('handles no tabs', () => {
    const empty = buildImportReview({
      tabs: [],
      existingBillNames: [],
      existingLocationNicknames: [],
      categories,
    });
    expect(empty.bills).toEqual([]);
    expect(empty.limits).toEqual([]);
  });
});

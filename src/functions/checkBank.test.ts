import { describe, expect, it } from 'vitest';
import { checkBank } from './checkBank';

const location = (balanceCents: number, extra = {}) => ({
  balanceCents,
  periodId: null,
  countsTowardBudget: true,
  deleted: false,
  ...extra,
});
const bill = (plannedAmountCents: number, extra = {}) => ({
  plannedAmountCents,
  actualAmountCents: null,
  isPaid: false,
  plannedPayoff: false,
  deleted: false,
  ...extra,
});

describe('checkBank', () => {
  it('compares the counted bank total with unpaid bills plus allowance money left', () => {
    expect(
      checkBank({
        locations: [location(100000), location(50000, { countsTowardBudget: false })],
        occurrences: [bill(30000), bill(10000, { isPaid: true })],
        limits: [
          { limitCents: 20000, usedCents: 5000 },
          { limitCents: null, usedCents: 9000 },
        ],
      }),
    ).toEqual({
      bankCents: 100000,
      unpaidBillsCents: 30000,
      allowanceLeftCents: 15000,
      differenceCents: 55000,
    });
  });

  it.each([
    ['a paid bill', bill(9000, { isPaid: true })],
    ['a deleted bill', bill(9000, { deleted: true })],
  ])('leaves out %s', (_label, occurrence) => {
    expect(
      checkBank({ locations: [location(1000)], occurrences: [occurrence], limits: [] })
        ?.unpaidBillsCents,
    ).toBe(0);
  });

  it('counts an unpaid bill planned to be paid off (the payoff is only a label)', () => {
    expect(
      checkBank({
        locations: [location(1000)],
        occurrences: [bill(9000, { plannedPayoff: true })],
        limits: [],
      })?.unpaidBillsCents,
    ).toBe(9000);
  });

  it('uses the actual amount when one is entered', () => {
    expect(
      checkBank({
        locations: [location(1000)],
        occurrences: [bill(5000, { actualAmountCents: 6000 })],
        limits: [],
      })?.differenceCents,
    ).toBe(-5000);
  });

  it('counts an overspent allowance as nothing left, not a negative', () => {
    expect(
      checkBank({
        locations: [location(1000)],
        occurrences: [],
        limits: [{ limitCents: 2000, usedCents: 3000 }],
      })?.allowanceLeftCents,
    ).toBe(0);
  });

  it.each([
    ['no places', []],
    ['only uncounted places', [location(1000, { countsTowardBudget: false })]],
    ['only past balances', [location(1000, { periodId: 'p0' })]],
    ['only removed places', [location(1000, { deleted: true })]],
  ])('returns null with %s', (_label, locations) => {
    expect(checkBank({ locations, occurrences: [], limits: [] })).toBeNull();
  });
});

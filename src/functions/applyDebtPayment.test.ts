import { describe, expect, it } from 'vitest';
import { applyDebtPayment, reverseDebtPayment } from './applyDebtPayment';

describe('applyDebtPayment', () => {
  it('lowers the balance by the payment minus estimated interest', () => {
    // $10,000 at 12% paid monthly: $100 interest, so a $500 payment lowers it by $400.
    expect(applyDebtPayment(1_000_000, 12, 50_000, 12)).toBe(960_000);
  });

  it('lowers the balance by the whole payment at 0% APR', () => {
    expect(applyDebtPayment(100_000, 0, 25_000, 12)).toBe(75_000);
  });

  it('never goes below zero', () => {
    expect(applyDebtPayment(10_000, 0, 25_000, 12)).toBe(0);
  });
});

describe('reverseDebtPayment', () => {
  it('undoes a payment', () => {
    expect(reverseDebtPayment(960_000, 12, 50_000, 12)).toBe(1_000_000);
    expect(reverseDebtPayment(75_000, 0, 25_000, 12)).toBe(100_000);
  });
});

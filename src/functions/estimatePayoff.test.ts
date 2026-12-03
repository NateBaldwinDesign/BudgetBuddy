import { describe, expect, it } from 'vitest';
import { estimatePayoff } from './estimatePayoff';

const monthly = { kind: 'monthlyOnDay', day: 15 } as const;

describe('estimatePayoff', () => {
  it('pays off a 0% loan in balance ÷ payment months', () => {
    expect(
      estimatePayoff(
        { balanceCents: 120_000, aprPercent: 0, plannedPaymentCents: 10_000, schedule: monthly },
        '2026-12-01',
      ),
    ).toEqual({
      status: 'paying',
      payoffDate: '2027-11-15',
      paymentsLeft: 12,
      totalInterestCents: 0,
    });
  });

  it('estimates a typical car loan', () => {
    // $20,000 at 6% with $400/month: about 58 payments and ~$3,100 interest.
    const result = estimatePayoff(
      { balanceCents: 2_000_000, aprPercent: 6, plannedPaymentCents: 40_000, schedule: monthly },
      '2026-12-01',
    );
    expect(result.status).toBe('paying');
    if (result.status !== 'paying') return;
    expect(result.paymentsLeft).toBe(58);
    expect(result.payoffDate).toBe('2031-09-15');
    expect(result.totalInterestCents).toBeGreaterThan(300_000);
    expect(result.totalInterestCents).toBeLessThan(320_000);
  });

  it('says it will never be paid off when the payment doesn’t cover interest', () => {
    expect(
      estimatePayoff(
        { balanceCents: 1_000_000, aprPercent: 24, plannedPaymentCents: 20_000, schedule: monthly },
        '2026-12-01',
      ),
    ).toEqual({ status: 'never' });
  });

  it('knows a zero balance is paid off', () => {
    expect(
      estimatePayoff(
        { balanceCents: 0, aprPercent: 5, plannedPaymentCents: 100, schedule: monthly },
        '2026-12-01',
      ),
    ).toEqual({ status: 'paidOff' });
  });
});

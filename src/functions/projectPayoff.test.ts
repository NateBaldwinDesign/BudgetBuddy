import { describe, expect, it } from 'vitest';
import { paymentToPayOffWithin, projectPayoff } from './projectPayoff';

const monthly = { kind: 'monthlyOnDay', day: 15 } as const;
const loan = { balanceCents: 120_000, aprPercent: 0, schedule: monthly };

describe('projectPayoff', () => {
  it('lists the balance after each payment, ending at zero, with the total cost', () => {
    const result = projectPayoff(loan, 40_000, '2026-12-01');
    expect(result).toEqual({
      status: 'paying',
      payoffDate: '2027-02-15',
      paymentsLeft: 3,
      totalInterestCents: 0,
      totalPaidCents: 120_000,
      points: [
        { date: '2026-12-01', balanceCents: 120_000 },
        { date: '2026-12-15', balanceCents: 80_000 },
        { date: '2027-01-15', balanceCents: 40_000 },
        { date: '2027-02-15', balanceCents: 0 },
      ],
    });
  });

  it('counts interest in the total cost', () => {
    const result = projectPayoff({ ...loan, aprPercent: 12 }, 40_000, '2026-12-01');
    expect(result).toMatchObject({ status: 'paying', paymentsLeft: 4 });
    if (result.status !== 'paying') return;
    expect(result.totalPaidCents).toBe(120_000 + result.totalInterestCents);
    expect(result.totalInterestCents).toBe(2_456);
  });

  it('says "never" with the interest per payment, and still shows the balance growing', () => {
    // $6,458.23 at 26.74%: about $143.91 of interest a month.
    const card = { balanceCents: 645_823, aprPercent: 26.74, schedule: monthly };
    const result = projectPayoff(card, 10_000, '2026-12-01');
    expect(result).toMatchObject({ status: 'never', interestPerPaymentCents: 14_391 });
    if (result.status !== 'never') return;
    expect(result.points[1]?.balanceCents).toBe(645_823 + 14_391 - 10_000);
    expect(result.points.at(-1)?.date.startsWith('2031')).toBe(true);
  });

  it('is already paid off when nothing is left', () => {
    expect(projectPayoff({ ...loan, balanceCents: 0 }, 10_000, '2026-12-01')).toEqual({
      status: 'paidOff',
    });
  });
});

describe('paymentToPayOffWithin', () => {
  it('finds the payment that pays off within 6 or 12 months', () => {
    expect(paymentToPayOffWithin(loan, 12, '2026-12-01')).toBe(10_000);
    expect(paymentToPayOffWithin(loan, 6, '2026-12-01')).toBe(20_000);
  });

  it('rounds up to a whole dollar that still makes the date, with interest', () => {
    const card = { balanceCents: 645_823, aprPercent: 26.74, schedule: monthly };
    const payment = paymentToPayOffWithin(card, 12, '2026-12-01');
    expect(payment).not.toBeNull();
    expect((payment ?? 1) % 100).toBe(0);
    const result = projectPayoff(card, payment ?? 0, '2026-12-01');
    expect(result).toMatchObject({ status: 'paying', paymentsLeft: 12 });
    const oneDollarLess = projectPayoff(card, (payment ?? 0) - 100, '2026-12-01');
    expect(oneDollarLess).toMatchObject({ paymentsLeft: 13 });
  });

  it('is null when nothing is left to pay', () => {
    expect(paymentToPayOffWithin({ ...loan, balanceCents: 0 }, 6, '2026-12-01')).toBeNull();
  });
});

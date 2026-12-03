const rateFor = (aprPercent: number, paymentsPerYear: number) => aprPercent / 100 / paymentsPerYear;

/** The balance after one payment: interest since the last payment is added, then the payment taken off. */
export function applyDebtPayment(
  balanceCents: number,
  aprPercent: number,
  paymentCents: number,
  paymentsPerYear: number,
): number {
  const interest = Math.round(balanceCents * rateFor(aprPercent, paymentsPerYear));
  return Math.max(0, balanceCents + interest - paymentCents);
}

/** The balance before a payment, for when a payment is un-marked. */
export function reverseDebtPayment(
  balanceCents: number,
  aprPercent: number,
  paymentCents: number,
  paymentsPerYear: number,
): number {
  return Math.round((balanceCents + paymentCents) / (1 + rateFor(aprPercent, paymentsPerYear)));
}

/** A percent of a total, rounded to the nearest cent. */
export function percentToCents(percent: number, totalCents: number): number {
  return Math.round((totalCents * percent) / 100);
}

/** An amount as a percent of a total, to one decimal place (0 when the total is 0). */
export function centsToPercent(cents: number, totalCents: number): number {
  if (totalCents <= 0) return 0;
  return Math.round((cents / totalCents) * 1000) / 10;
}

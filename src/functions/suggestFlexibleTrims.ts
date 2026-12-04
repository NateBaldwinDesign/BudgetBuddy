export interface FlexibleTrims {
  /** New allowance amount per flexible category. */
  amounts: Map<string, number>;
  trimmedCents: number;
  /** Shortfall left after every flexible allowance reaches zero. */
  stillShortCents: number;
}

/**
 * Suggests smaller flexible allowances (fun money) so a short paycheck balances, trimming each
 * by the same share. Returns null when nothing is short.
 */
export function suggestFlexibleTrims(
  shortfallCents: number,
  flexibleAmounts: ReadonlyMap<string, number>,
): FlexibleTrims | null {
  if (shortfallCents <= 0) return null;
  const total = [...flexibleAmounts.values()].reduce((sum, value) => sum + value, 0);
  const trimTotal = Math.min(shortfallCents, total);
  const amounts = new Map<string, number>();
  let trimmed = 0;
  const entries = [...flexibleAmounts.entries()];
  entries.forEach(([id, amount], index) => {
    // The last one takes the rounding remainder so the trims add up exactly.
    const isLast = index === entries.length - 1;
    const trim = isLast
      ? trimTotal - trimmed
      : total === 0
        ? 0
        : Math.round((amount * trimTotal) / total);
    const bounded = Math.min(amount, trim);
    trimmed += bounded;
    amounts.set(id, amount - bounded);
  });
  return { amounts, trimmedCents: trimmed, stillShortCents: shortfallCents - trimmed };
}

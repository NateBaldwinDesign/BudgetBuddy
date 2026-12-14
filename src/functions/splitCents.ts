/**
 * Splits a total into parts in proportion to the weights, exact to the cent (the parts always add
 * up to the total). Leftover cents go to the parts with the largest remainders, first one wins a
 * tie. If every weight is zero, the total is split evenly.
 */
export function splitCents(totalCents: number, weights: readonly number[]): number[] {
  if (weights.length === 0) return [];
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  const shares = weightTotal > 0 ? weights : weights.map(() => 1);
  const shareTotal = weightTotal > 0 ? weightTotal : weights.length;
  const exact = shares.map((share) => (totalCents * share) / shareTotal);
  const parts = exact.map(Math.floor);
  let leftover = totalCents - parts.reduce((sum, cents) => sum + cents, 0);
  const byRemainder = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of byRemainder) {
    if (leftover <= 0) break;
    parts[index] = (parts[index] ?? 0) + 1;
    leftover -= 1;
  }
  return parts;
}

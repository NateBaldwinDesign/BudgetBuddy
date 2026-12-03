const dollarFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

/** Formats whole cents (e.g. 303126) as dollars (e.g. "$3,031.26"). */
export function formatMoney(cents: number): string {
  return dollarFormatter.format(cents / 100);
}

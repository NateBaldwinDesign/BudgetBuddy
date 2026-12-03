const MONEY_PATTERN = /^(-)?\$?(\d{1,3}(?:,\d{3})*|\d+)?(?:\.(\d{1,2}))?$/;

/** Reads typed or pasted money ("$1,000.50", "(212.00)") as whole cents, or null if it isn't money. */
export function parseMoneyInput(input: string): number | null {
  let text = input.trim().replace(/\s/g, '');
  let isNegative = false;
  if (text.startsWith('(') && text.endsWith(')')) {
    isNegative = true;
    text = text.slice(1, -1);
  }
  const match = MONEY_PATTERN.exec(text);
  if (!match) return null;
  const [, minusSign, wholePart, centsPart] = match;
  if (wholePart === undefined && centsPart === undefined) return null;

  const dollars = Number((wholePart ?? '0').replace(/,/g, ''));
  const cents = Number((centsPart ?? '0').padEnd(2, '0'));
  const total = dollars * 100 + cents;
  return isNegative || minusSign ? -total : total;
}

export const MERCHANT_MATCH_MIN_LETTERS = 3;
const MAX_MATCHES = 8;

/**
 * Merchants that contain what was typed (ignoring capitals), once at least 3 letters are typed.
 * Names that start with it come first; the exact name already typed isn't repeated.
 */
export function matchMerchants(merchants: readonly string[], typed: string): string[] {
  const query = typed.trim().toLocaleLowerCase();
  if (query.length < MERCHANT_MATCH_MIN_LETTERS) return [];
  const matches = merchants.filter((name) => {
    const lower = name.toLocaleLowerCase();
    return lower !== query && lower.includes(query);
  });
  const startsWith = (name: string) => name.toLocaleLowerCase().startsWith(query);
  return [...matches.filter(startsWith), ...matches.filter((name) => !startsWith(name))].slice(
    0,
    MAX_MATCHES,
  );
}

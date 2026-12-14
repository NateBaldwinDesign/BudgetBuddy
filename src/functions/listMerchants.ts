/** Every merchant used on a purchase, once each (newest spelling), most used first, then A to Z. */
export function listMerchants(
  purchases: readonly { merchant: string; date: string; deleted: boolean }[],
): string[] {
  const byKey = new Map<string, { name: string; date: string; count: number }>();
  for (const purchase of purchases) {
    const name = purchase.merchant.trim();
    if (purchase.deleted || !name) continue;
    const key = name.toLocaleLowerCase();
    const found = byKey.get(key);
    if (!found) byKey.set(key, { name, date: purchase.date, count: 1 });
    else {
      found.count += 1;
      if (purchase.date >= found.date) Object.assign(found, { name, date: purchase.date });
    }
  }
  return [...byKey.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .map((merchant) => merchant.name);
}

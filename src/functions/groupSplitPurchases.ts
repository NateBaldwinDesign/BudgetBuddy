export interface SplitPurchaseGroup<T> {
  /** The first part; its date, merchant, and note stand for the whole purchase. */
  purchase: T;
  totalCents: number;
  partIds: string[];
}

/** One entry per purchase: parts sharing a split id are combined, in the order their first part appears. */
export function groupSplitPurchases<
  T extends { id: string; amountCents: number; splitId: string | null },
>(purchases: readonly T[]): SplitPurchaseGroup<T>[] {
  const groups: SplitPurchaseGroup<T>[] = [];
  const bySplitId = new Map<string, SplitPurchaseGroup<T>>();
  for (const purchase of purchases) {
    const existing = purchase.splitId ? bySplitId.get(purchase.splitId) : undefined;
    if (existing) {
      existing.totalCents += purchase.amountCents;
      existing.partIds.push(purchase.id);
      continue;
    }
    const group = { purchase, totalCents: purchase.amountCents, partIds: [purchase.id] };
    groups.push(group);
    if (purchase.splitId) bySplitId.set(purchase.splitId, group);
  }
  return groups;
}

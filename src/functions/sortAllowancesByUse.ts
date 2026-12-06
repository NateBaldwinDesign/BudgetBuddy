import type { Allowance, Purchase } from '../data/schemas';

type AllowanceFields = Pick<Allowance, 'id' | 'name' | 'deleted' | 'archived'>;

/** Active allowances with the ones used most for purchases first (ties keep their usual order). */
export function sortAllowancesByUse<Row extends AllowanceFields>(
  allowances: readonly Row[],
  purchases: readonly Pick<Purchase, 'allowanceId' | 'deleted'>[],
): Row[] {
  const uses = new Map<string, number>();
  for (const purchase of purchases) {
    if (!purchase.deleted && purchase.allowanceId)
      uses.set(purchase.allowanceId, (uses.get(purchase.allowanceId) ?? 0) + 1);
  }
  return allowances
    .filter((allowance) => !allowance.deleted && !allowance.archived)
    .map((allowance, index) => ({ allowance, index }))
    .sort(
      (a, b) =>
        (uses.get(b.allowance.id) ?? 0) - (uses.get(a.allowance.id) ?? 0) || a.index - b.index,
    )
    .map(({ allowance }) => allowance);
}

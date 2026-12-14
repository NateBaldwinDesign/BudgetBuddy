import type { Allowance, MiniBudgetFunding } from '../data/schemas';

export interface SetAsideLine {
  allowanceId: string;
  name: string;
  cents: number;
}

/** "Set aside for Christmas": money one paycheck puts into each mini budget. */
export function listMiniBudgetSetAside(
  funding: readonly Pick<
    MiniBudgetFunding,
    'allowanceId' | 'amountCents' | 'source' | 'periodId' | 'deleted'
  >[],
  allowances: readonly Pick<Allowance, 'id' | 'name' | 'deleted'>[],
  periodId: string,
): SetAsideLine[] {
  const lines: SetAsideLine[] = [];
  for (const row of funding) {
    if (row.deleted || row.source !== 'paycheck' || row.periodId !== periodId) continue;
    const budget = allowances.find((allowance) => allowance.id === row.allowanceId);
    if (!budget || budget.deleted) continue;
    lines.push({ allowanceId: budget.id, name: budget.name, cents: row.amountCents });
  }
  return lines;
}

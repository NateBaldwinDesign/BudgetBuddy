import { AllowanceFundingChangeSchema, type AllowanceFundingChange } from '../schemas';
import type { BudgetDatabase, ConflictRecord } from '../storage/database';
import { resolveAllowanceFunding } from '../../functions/resolveAllowanceFunding';
import { readValidatedEntityRows } from '../stores/createEntityStore';

/** Different command IDs can still compete for the same financial source or recurring branch. */
export async function refreshAllowanceFundingConflicts(database: BudgetDatabase): Promise<void> {
  const [changes, allowances, periods, purchases, limits] = await Promise.all([
    readValidatedEntityRows('allowanceFundingChanges', database),
    readValidatedEntityRows('allowances', database),
    readValidatedEntityRows('payPeriods', database),
    readValidatedEntityRows('purchases', database),
    readValidatedEntityRows('spendingLimits', database),
  ]);
  const result = resolveAllowanceFunding(limits, purchases, {
    periods: periods.filter((row) => !row.deleted),
    fundingChanges: changes,
    purchases,
    monthlyIds: new Set(allowances.filter((row) => row.frequency === 'month').map((row) => row.id)),
    paycheckById: new Map(allowances.map((row) => [row.id, row.monthPaycheck])),
  });
  const conflicts = new Map<string, ConflictRecord>();
  for (const issue of result.issues.filter((row) => row.message.includes('competing'))) {
    const proposals = issue.changeIds
      .map((id) => changes.find((row) => row.id === id))
      .filter((row): row is AllowanceFundingChange => Boolean(row));
    const [first, ...others] = proposals;
    if (!first) continue;
    for (const other of others) {
      const id = `allowance-funding:${[first.id, other.id].sort().join(':')}`;
      conflicts.set(id, {
        id,
        entity: 'allowanceFundingChanges',
        entityId: first.id,
        itemName: 'Allowance funding',
        field: 'fundingProposal',
        ourValue: first,
        theirValue: other,
        theirUpdatedBy: other.updatedBy,
        detectedAt: new Date().toISOString(),
      });
    }
  }
  await database.transaction('rw', database.conflicts, async () => {
    const obsolete = (await database.conflicts.toArray()).filter(
      (row) => row.field === 'fundingProposal' && !conflicts.has(row.id),
    );
    await database.conflicts.bulkDelete(obsolete.map((row) => row.id));
    await database.conflicts.bulkPut([...conflicts.values()]);
  });
}

export function describeFundingProposal(value: unknown): string {
  const parsed = AllowanceFundingChangeSchema.safeParse(value);
  if (!parsed.success) return 'Funding proposal could not be read. Reopen after syncing.';
  const { proposal } = parsed.data;
  return `${proposal.entries.map((entry) => `${entry.month}: $${(entry.movableCents / 100).toFixed(2)} unused funding`).join('; ')} → ${proposal.destinationPeriodId}; ${proposal.scope === 'once' ? 'just this funding' : `${proposal.placement} paycheck each month`}. Earlier charges stay protected.`;
}

import type { Allowance } from '../data/schemas';
import { listAllowancePeriodIds, paycheckFor, type MonthlyPlan } from './monthlyAllowances';
import { toPlainDate, type PlainDate } from './plainDate';
import type { LimitFields } from './totalLimitsForPeriod';
import type { PurchaseFields } from './totalOverspentForPeriod';

type ArchiveFields = Pick<Allowance, 'id' | 'archived'> &
  Partial<Pick<Allowance, 'archivedOn' | 'updatedAt'>>;

interface WithoutArchivedLimitsInput<Limit extends LimitFields> {
  limits: readonly Limit[];
  allowances: readonly ArchiveFields[];
  purchases: readonly PurchaseFields[];
  periodId: string;
  /** The paycheck's last day. Unknown means it counts as not ended yet. */
  endDate: PlainDate | undefined;
  plan?: MonthlyPlan;
}

/**
 * When an allowance was archived. Allowances archived before we saved this date use the
 * day they were last changed (archiving is usually the last change).
 */
export function archivedOnFor(allowance: ArchiveFields): PlainDate | null {
  if (!allowance.archived) return null;
  if (allowance.archivedOn) return allowance.archivedOn;
  const updated = allowance.updatedAt ? new Date(allowance.updatedAt) : null;
  return updated && !Number.isNaN(updated.getTime()) ? toPlainDate(updated) : null;
}

/**
 * The limits that count for a paycheck. An archived allowance still counts on paychecks that
 * ended before it was archived, so finished paychecks never change. From the paycheck it was
 * archived in onward it drops off, unless purchases are still logged to it there (or that
 * allowance period, if it's monthly).
 */
export function withoutArchivedLimits<Limit extends LimitFields>({
  limits,
  allowances,
  purchases,
  periodId,
  endDate,
  plan,
}: WithoutArchivedLimitsInput<Limit>): Limit[] {
  const archivedIds = new Set(
    allowances
      .filter((allowance) => {
        if (!allowance.archived) return false;
        const archivedOn = archivedOnFor(allowance);
        return !(endDate && archivedOn && endDate < archivedOn);
      })
      .map((allowance) => allowance.id),
  );
  if (archivedIds.size === 0) return [...limits];
  const inUse = new Set<string>();
  for (const purchase of purchases) {
    if (purchase.deleted || !purchase.allowanceId || !archivedIds.has(purchase.allowanceId))
      continue;
    const periodIds =
      plan?.monthlyIds.has(purchase.allowanceId) === true
        ? listAllowancePeriodIds(plan.periods, periodId, paycheckFor(plan, purchase.allowanceId))
        : [periodId];
    if (periodIds.includes(purchase.periodId ?? '')) inUse.add(purchase.allowanceId);
  }
  return limits.filter(
    (limit) => !archivedIds.has(limit.allowanceId) || inUse.has(limit.allowanceId),
  );
}

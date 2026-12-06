import type { PayPeriod } from '../data/schemas';

export type CarryoverPeriod = Pick<
  PayPeriod,
  'id' | 'leftoverChoice' | 'leftoverAmountCents' | 'carryoverCents'
>;

/** The "From last paycheck" line on one paycheck, in cents. */
export interface Carryover {
  /** What's used: the corrected amount if there is one, otherwise our estimate. */
  cents: number;
  /** Our estimate from the last paycheck. */
  calculatedCents: number;
  isCorrected: boolean;
}

/**
 * Works out what each paycheck starts with from the one before it, oldest first.
 * - A corrected amount always wins, and later paychecks build on it.
 * - A rolled-over leftover carries the amount saved when we chose it.
 * - A saved or left-alone leftover carries nothing.
 * - Undecided: the last paycheck's leftover (including what it carried in).
 * Paychecks that already got an old "Left over" income entry carry nothing, so it isn't counted twice.
 */
export function calculateCarryovers(
  periodsOldestFirst: readonly CarryoverPeriod[],
  leftBeforeCarryover: (period: CarryoverPeriod) => number,
  periodIdsWithOldRollover: ReadonlySet<string>,
): Record<string, Carryover> {
  const result: Record<string, Carryover> = {};
  let previous: CarryoverPeriod | null = null;
  let previousLeftoverCents = 0;
  for (const period of periodsOldestFirst) {
    let calculatedCents = 0;
    if (previous && !periodIdsWithOldRollover.has(period.id)) {
      if (previous.leftoverChoice === 'rolled') calculatedCents = previous.leftoverAmountCents ?? 0;
      else if (previous.leftoverChoice === null) calculatedCents = previousLeftoverCents;
    }
    const isCorrected = period.carryoverCents !== null;
    const cents = period.carryoverCents ?? calculatedCents;
    result[period.id] = { cents, calculatedCents, isCorrected };
    previousLeftoverCents = leftBeforeCarryover(period) + cents;
    previous = period;
  }
  return result;
}

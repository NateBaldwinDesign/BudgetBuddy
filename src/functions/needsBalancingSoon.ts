import type { BalanceSuggestion } from './suggestBalance';

/** How many paychecks ahead we warn about an uneven paycheck, so there's time to move bills. */
export const BALANCE_ALERT_PAYCHECKS = 2;

/**
 * True when balancing would move a bill into or out of this paycheck or one of the next
 * two — in other words, a paycheck coming up soon isn't balanced yet.
 */
export function needsBalancingSoon(suggestion: BalanceSuggestion): boolean {
  const soonIds = new Set(
    suggestion.before.slice(0, BALANCE_ALERT_PAYCHECKS + 1).map((total) => total.periodId),
  );
  return suggestion.moves.some(
    (move) => soonIds.has(move.fromPeriodId) || soonIds.has(move.toPeriodId),
  );
}

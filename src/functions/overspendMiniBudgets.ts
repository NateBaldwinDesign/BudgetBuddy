import { accountMiniBudgets, type MiniBudgetAccountingInput } from './accountMiniBudgets';

export type OverspendMiniBudgetsInput = MiniBudgetAccountingInput;

/**
 * Mini budget spending beyond the money added to it, by paycheck id, in cents (decision 0051).
 * Purchases are taken in date order; the part that goes past the money in lands on the paycheck
 * that purchase is in, like going over an allowance.
 */
export function overspendMiniBudgets(input: OverspendMiniBudgetsInput): Map<string, number> {
  const accounting = accountMiniBudgets(input);
  if (accounting.issues.length > 0) throw new Error(accounting.issues.join(' '));
  return accounting.directByPeriod;
}

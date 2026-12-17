import type { MonthPaycheck } from './monthlyAllowances';

/** Shared "How often" choices for allowances and savings goals. */
export const FREQUENCY_OPTIONS = [
  { value: 'paycheck', label: 'Each paycheck' },
  { value: 'month', label: 'Each month' },
] as const;

export const MONTH_PAYCHECK_OPTIONS = [
  { value: 'first', label: '1st paycheck' },
  { value: 'second', label: '2nd paycheck' },
  { value: 'split', label: 'Split evenly' },
] as const;

export const MONTH_PAYCHECK_HINTS: Record<MonthPaycheck, string> = {
  first:
    'The whole amount comes out of the first paycheck each month. In months with three paychecks, the others set none aside.',
  second:
    'The whole amount comes out of the second paycheck each month. In months with three paychecks, the others set none aside.',
  split:
    'Split evenly across the paychecks that start in each month. In months with three paychecks, each one sets aside a little less.',
};

/** Extra hint for a 2nd-paycheck allowance: when its spending starts fresh. */
export const SECOND_PAYCHECK_SPENDING_HINT =
  'Spending counts against it until next month’s second paycheck, then it starts fresh.';

export const MONTH_PAYCHECK_LABELS: Record<MonthPaycheck, string> = {
  first: 'Monthly, 1st paycheck',
  second: 'Monthly, 2nd paycheck',
  split: 'Monthly',
};

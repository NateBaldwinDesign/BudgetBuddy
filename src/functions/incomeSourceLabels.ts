import type { IncomeSourceKind } from '../data/schemas';

export const INCOME_SOURCE_LABELS: Record<IncomeSourceKind, string> = {
  paycheck: 'Paycheck',
  venmo: 'Venmo',
  bakery: 'Bakery',
  farmStand: 'Farm stand',
  market: 'Market',
  other: 'Other',
};

export const INCOME_SOURCE_OPTIONS = Object.entries(INCOME_SOURCE_LABELS).map(([value, label]) => ({
  value: value as IncomeSourceKind,
  label,
}));

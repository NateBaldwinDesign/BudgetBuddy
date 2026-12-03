import { formatMoney } from './formatMoney';
import { formatShortDate } from './formatShortDate';
import type { LimitStatus } from './getLimitStatus';
import type { PlainDate } from './plainDate';

export type HealthLevel = 'onTrack' | 'watch' | 'danger';

export interface PeriodHealthInput {
  incomeCents: number;
  /** What's left after bills, planned expenses, and spending limits. */
  freeToSpendCents: number;
  limits: readonly { categoryName: string; status: LimitStatus }[];
  overdue: readonly { name: string; payBy: PlainDate; isPastGrace: boolean }[];
}

export interface PeriodHealth {
  level: HealthLevel;
  /** Plain sentences, most serious first. */
  reasons: string[];
}

/** Whether this pay period is on track, worth watching, or in the danger zone, and why. */
export function getPeriodHealth({
  incomeCents,
  freeToSpendCents,
  limits,
  overdue,
}: PeriodHealthInput): PeriodHealth {
  const danger: string[] = [];
  const watch: string[] = [];

  if (freeToSpendCents < 0) {
    danger.push(`Planned spending is ${formatMoney(-freeToSpendCents)} more than what’s coming in`);
  } else if (incomeCents > 0 && freeToSpendCents < incomeCents * 0.1) {
    watch.push(`Only ${formatMoney(freeToSpendCents)} free to spend`);
  }
  for (const limit of limits) {
    if (limit.status === 'danger') danger.push(`${limit.categoryName} is at or over its limit`);
    if (limit.status === 'caution')
      watch.push(`${limit.categoryName} is getting close to its limit`);
  }
  for (const bill of overdue) {
    if (bill.isPastGrace) danger.push(`${bill.name} is late`);
    else watch.push(`${bill.name} is past due. Pay by ${formatShortDate(bill.payBy)} to stay safe`);
  }

  const level: HealthLevel = danger.length > 0 ? 'danger' : watch.length > 0 ? 'watch' : 'onTrack';
  return { level, reasons: [...danger, ...watch] };
}

import type {
  Allowance,
  MiniBudgetFunding,
  MiniBudgetGroup,
  MiniBudgetLine,
  Purchase,
} from '../data/schemas';
import { comparePlainDates, type PlainDate } from './plainDate';

export interface MiniBudgetLineSummary {
  id: string;
  name: string;
  plannedCents: number;
  spentCents: number;
}

export interface MiniBudgetGroupSummary {
  id: string;
  name: string;
  plannedCents: number;
  spentCents: number;
  lines: MiniBudgetLineSummary[];
}

export interface MiniBudgetSummary {
  /** Compatibility name for the spending target, never the funding pot. */
  totalCents: number;
  targetCents?: number | null;
  moneyInCents?: number;
  plannedCents: number;
  spentCents: number;
  /** Negative when more is planned than the target; null when no target is set. */
  leftToPlanCents: number | null;
  /** Negative when over budget. */
  leftToSpendCents: number | null;
  groups: MiniBudgetGroupSummary[];
  /** Spent on purchases with no line (or a line that was removed). */
  notPlannedYetSpentCents: number;
}

export interface MiniBudgetParts {
  budget: Pick<Allowance, 'id' | 'otherMoneyCents'> & { spendingTargetCents?: number | null };
  funding: readonly Pick<MiniBudgetFunding, 'allowanceId' | 'amountCents' | 'deleted'>[];
  groups: readonly Pick<MiniBudgetGroup, 'id' | 'allowanceId' | 'name' | 'sortOrder' | 'deleted'>[];
  lines: readonly Pick<
    MiniBudgetLine,
    'id' | 'allowanceId' | 'groupId' | 'name' | 'plannedCents' | 'sortOrder' | 'deleted'
  >[];
  purchases: readonly Pick<
    Purchase,
    'allowanceId' | 'miniBudgetLineId' | 'amountCents' | 'deleted'
  >[];
}

const bySortOrder = (a: { sortOrder: number }, b: { sortOrder: number }) =>
  a.sortOrder - b.sortOrder;

/** Target planning and lifetime spending, independent of reserved money. */
export function summarizeMiniBudget({
  budget,
  funding,
  groups,
  lines,
  purchases,
}: MiniBudgetParts): MiniBudgetSummary {
  const own = <Row extends { allowanceId: string | null; deleted: boolean }>(
    rows: readonly Row[],
  ) => rows.filter((row) => !row.deleted && row.allowanceId === budget.id);

  const moneyInCents =
    budget.otherMoneyCents + own(funding).reduce((sum, row) => sum + row.amountCents, 0);
  const ownLines = own(lines);
  const lineIds = new Set(ownLines.map((line) => line.id));

  const spentByLine = new Map<string, number>();
  let spentCents = 0;
  let notPlannedYetSpentCents = 0;
  for (const purchase of own(purchases)) {
    spentCents += purchase.amountCents;
    const lineId = purchase.miniBudgetLineId;
    if (lineId && lineIds.has(lineId)) {
      spentByLine.set(lineId, (spentByLine.get(lineId) ?? 0) + purchase.amountCents);
    } else {
      notPlannedYetSpentCents += purchase.amountCents;
    }
  }

  const groupSummaries = [...own(groups)].sort(bySortOrder).map((group) => {
    const groupLines = ownLines
      .filter((line) => line.groupId === group.id)
      .sort(bySortOrder)
      .map((line) => ({
        id: line.id,
        name: line.name,
        plannedCents: line.plannedCents,
        spentCents: spentByLine.get(line.id) ?? 0,
      }));
    return {
      id: group.id,
      name: group.name,
      plannedCents: groupLines.reduce((sum, line) => sum + line.plannedCents, 0),
      spentCents: groupLines.reduce((sum, line) => sum + line.spentCents, 0),
      lines: groupLines,
    };
  });

  const plannedCents = groupSummaries.reduce((sum, group) => sum + group.plannedCents, 0);
  const targetCents =
    budget.spendingTargetCents === undefined
      ? plannedCents > 0
        ? plannedCents
        : null
      : budget.spendingTargetCents;
  const totalCents = targetCents ?? 0;
  return {
    totalCents,
    targetCents,
    moneyInCents,
    plannedCents,
    spentCents,
    leftToPlanCents: targetCents === null ? null : targetCents - plannedCents,
    leftToSpendCents: targetCents === null ? null : targetCents - spentCents,
    groups: groupSummaries,
    notPlannedYetSpentCents,
  };
}

/** Whether a date falls in a mini budget's spending window (open-ended if a date is missing). */
export function isMiniBudgetOpen(
  budget: Pick<Allowance, 'startDate' | 'endDate'>,
  date: PlainDate,
): boolean {
  if (budget.startDate && comparePlainDates(date, budget.startDate) < 0) return false;
  if (budget.endDate && comparePlainDates(date, budget.endDate) > 0) return false;
  return true;
}

/** Whether any day of a paycheck falls in a mini budget's spending window. */
export function doesMiniBudgetOverlap(
  budget: Pick<Allowance, 'startDate' | 'endDate'>,
  period: { startDate: PlainDate; endDate: PlainDate },
): boolean {
  if (budget.startDate && comparePlainDates(period.endDate, budget.startDate) < 0) return false;
  if (budget.endDate && comparePlainDates(period.startDate, budget.endDate) > 0) return false;
  return true;
}

import type { AllowanceFundingChange, Purchase } from '../data/schemas';
import { listMonthPeriodIds, paycheckFor, type MonthlyPlan } from './monthlyAllowances';
import type { PlainDate } from './plainDate';
import type { LimitFields } from './totalLimitsForPeriod';

type ProposalEntry = AllowanceFundingChange['proposal']['entries'][number];
export type FundingCoverage = ProposalEntry['purchases'][number];
export interface FundingWindow {
  id: string;
  allowanceId: string;
  month: string;
  periodId: string;
  amountCents: number;
  startDate: PlainDate;
  nextDate?: PlainDate;
  lots: { periodId: string; amountCents: number; usedCents: number }[];
}
export interface FundingPeriod {
  deductions: Map<string, number>;
  direct: Map<string, number>;
  releasedCents: number;
}
export interface FundingIssue {
  allowanceId: string;
  effectiveDate: PlainDate;
  message: string;
  changeIds: string[];
}
export interface AllowanceFundingResult {
  windows: FundingWindow[];
  purchases: Map<string, FundingCoverage>;
  periods: Map<string, FundingPeriod>;
  managedFrom: Map<string, PlainDate>;
  issues: FundingIssue[];
}

export function isFundingManaged(
  result: AllowanceFundingResult,
  plan: MonthlyPlan,
  allowanceId: string,
  periodId: string,
): boolean {
  const boundary = result.managedFrom.get(allowanceId);
  const date = plan.periods.find((period) => period.id === periodId)?.startDate;
  return boundary !== undefined && date !== undefined && date >= boundary;
}

/** Resolves complete commands, never a timestamp/row-order winner between competing proposals. */
export function resolveAllowanceFunding(
  limits: readonly LimitFields[],
  purchases: readonly Purchase[],
  plan: MonthlyPlan,
): AllowanceFundingResult {
  const result: AllowanceFundingResult = {
    windows: [],
    purchases: new Map(),
    periods: new Map(),
    managedFrom: new Map(),
    issues: [],
  };
  const changes = (plan.fundingChanges ?? []).filter((row) => !row.deleted);
  const resolvedIds = new Set(changes.flatMap((change) => change.proposal.resolves));
  const active = changes.filter((change) => !resolvedIds.has(change.id));
  const sortedPeriods = [...plan.periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const periodById = new Map(sortedPeriods.map((period) => [period.id, period]));
  const issue = (allowanceId: string, date: PlainDate, message: string, changeIds: string[]) => {
    result.issues.push({ allowanceId, effectiveDate: date, message, changeIds });
  };
  for (const allowanceId of plan.monthlyIds) {
    const legacy = active.flatMap((change) =>
      change.proposal.entries
        .filter((entry) => entry.allowanceId === allowanceId)
        .map((entry) => ({
          change,
          entry,
        })),
    );
    const first = legacy.reduce<string | undefined>(
      (date, row) =>
        !date || row.change.proposal.effectiveDate < date
          ? row.change.proposal.effectiveDate
          : date,
      undefined,
    );
    if (first) result.managedFrom.set(allowanceId, first);
    const paycheck = legacy[0]?.entry.legacyPaycheck ?? paycheckFor(plan, allowanceId);
    if (legacy.some((row) => row.entry.legacyPaycheck !== paycheck))
      issue(
        allowanceId,
        first ?? '1970-01-01',
        'Original allowance placement disagrees between funding records. Review shared funding history.',
        legacy.map((row) => row.change.id),
      );
    for (const purchase of purchases.filter(
      (row) => !row.deleted && row.allowanceId === allowanceId && row.allowanceCoverage,
    )) {
      if (!changes.some((row) => row.id === purchase.allowanceCoverage?.changeId)) {
        const date = periodById.get(purchase.periodId)?.startDate ?? purchase.date;
        issue(
          allowanceId,
          date,
          'Wait for the purchase’s allowance funding record to sync before using this balance.',
          [purchase.allowanceCoverage?.changeId ?? ''],
        );
        if (!result.managedFrom.has(allowanceId)) result.managedFrom.set(allowanceId, date);
      }
    }
    if (paycheck === 'split') continue;
    const chain: typeof legacy = [];
    const pending = [...legacy];
    while (pending.length > 0) {
      const next = pending.filter(
        (row) => row.entry.parentChangeId === (chain.at(-1)?.change.id ?? null),
      );
      if (next.length !== 1) {
        issue(
          allowanceId,
          first ?? sortedPeriods[0]?.startDate ?? '1970-01-01',
          next.length > 1
            ? 'Review competing allowance funding moves before planning this paycheck.'
            : 'Wait for the complete allowance funding history to sync, then reopen this paycheck.',
          pending.map((row) => row.change.id),
        );
        break;
      }
      const row = next[0];
      if (!row) break;
      chain.push(row);
      pending.splice(pending.indexOf(row), 1);
    }
    const monthIds = new Map<string, string[]>();
    for (const period of sortedPeriods)
      monthIds.set(period.startDate.slice(0, 7), listMonthPeriodIds(sortedPeriods, period.id));
    for (const [month, ids] of monthIds) {
      const originalId = ids[Math.min(paycheck === 'first' ? 0 : 1, ids.length - 1)];
      if (!originalId) continue;
      let periodId = originalId;
      let selected: (typeof legacy)[number] | undefined;
      let amountCents =
        limits.find(
          (row) => !row.deleted && row.allowanceId === allowanceId && row.periodId === ids[0],
        )?.amountCents ??
        limits.find(
          (row) => !row.deleted && row.allowanceId === allowanceId && row.periodId === null,
        )?.amountCents ??
        0;
      for (const row of chain) {
        if (row.entry.month === month) {
          selected = row;
          periodId = row.change.proposal.destinationPeriodId;
          amountCents = row.entry.amountCents;
        }
      }
      const recurringRule = chain
        .filter((row) => row.change.proposal.scope === 'future' && row.entry.month < month)
        .reduce<(typeof chain)[number] | undefined>(
          (latest, row) => (!latest || row.entry.month >= latest.entry.month ? row : latest),
          undefined,
        );
      if (recurringRule) {
        const placement = recurringRule.change.proposal.placement;
        periodId =
          ids[
            placement === 'first'
              ? 0
              : placement === 'last'
                ? ids.length - 1
                : Math.min(1, ids.length - 1)
          ] ?? originalId;
      }
      // A later recurring rule must not erase an already-approved one-time exception.
      const exception = chain.findLast((row) => row.entry.month === month);
      if (exception) {
        selected = exception;
        periodId = exception.change.proposal.destinationPeriodId;
        amountCents = exception.entry.amountCents;
      }
      const override = limits.find(
        (row) => !row.deleted && row.allowanceId === allowanceId && row.periodId === ids[0],
      );
      if (selected && override) {
        if (override.amountCents < selected.entry.protectedCents) {
          issue(
            allowanceId,
            first ?? '1970-01-01',
            'This monthly amount is below its recorded spending. Restore the amount before changing funding.',
            [selected.change.id],
          );
        } else amountCents = override.amountCents;
      }
      if (
        !selected &&
        limits.some(
          (row) =>
            !row.deleted &&
            row.allowanceId === allowanceId &&
            row.periodId === originalId &&
            row.amountCents === 0,
        )
      )
        amountCents = 0;
      const source = periodById.get(periodId);
      if (!source) {
        issue(
          allowanceId,
          first ?? '1970-01-01',
          'The funding paycheck is missing. Review its date before moving funding.',
          selected ? [selected.change.id] : [],
        );
        continue;
      }
      const original = periodById.get(originalId);
      if (!original) continue;
      if (!selected && plan.trackingStartDate && original.startDate < plan.trackingStartDate)
        amountCents = 0;
      const lots = selected
        ? [
            {
              periodId: selected.entry.sourcePeriodId,
              amountCents: selected.entry.protectedCents,
              usedCents: 0,
            },
            { periodId, amountCents: amountCents - selected.entry.protectedCents, usedCents: 0 },
          ]
        : [{ periodId, amountCents, usedCents: 0 }];
      // A successor's protected allocation can reference any earlier source of this stable window.
      const latestProtection = chain.at(-1)?.entry.purchases ?? [];
      if (selected || recurringRule) {
        const protectedBySource = new Map<string, number>();
        for (const anchor of latestProtection)
          for (const part of anchor.coverage) {
            if (part.windowId === `${allowanceId}_${month}`)
              protectedBySource.set(
                part.periodId,
                (protectedBySource.get(part.periodId) ?? 0) + part.amountCents,
              );
          }
        const protectedTotal = [...protectedBySource.values()].reduce(
          (sum, cents) => sum + cents,
          0,
        );
        if (protectedTotal > amountCents)
          issue(
            allowanceId,
            first ?? source.startDate,
            'Recorded funding exceeds this monthly amount. Review the allowance amount.',
            chain.map((row) => row.change.id),
          );
        lots.splice(
          0,
          lots.length,
          ...[...protectedBySource].map(([sourceId, cents]) => ({
            periodId: sourceId,
            amountCents: cents,
            usedCents: 0,
          })),
          { periodId, amountCents: Math.max(0, amountCents - protectedTotal), usedCents: 0 },
        );
      }
      result.windows.push({
        id: `${allowanceId}_${month}`,
        allowanceId,
        month,
        periodId,
        amountCents,
        startDate: source.startDate,
        lots,
      });
    }
    const windows = result.windows.filter((window) => window.allowanceId === allowanceId);
    for (let index = 0; index < windows.length; index += 1) {
      const window = windows[index];
      if (!window) continue;
      const next = windows[index + 1];
      if (next) {
        window.nextDate = next.startDate;
        if (next.startDate <= window.startDate)
          issue(
            allowanceId,
            first ?? window.startDate,
            'Two monthly funding windows overlap. Choose another paycheck or move just one funding.',
            chain.map((row) => row.change.id),
          );
      }
    }
    const live = purchases.filter((row) => !row.deleted && row.allowanceId === allowanceId);
    const protectedById = new Map<string, FundingCoverage>();
    for (const { entry } of chain)
      for (const anchor of entry.purchases) protectedById.set(anchor.purchaseId, anchor);
    const applyCoverage = (purchase: Purchase, anchor: FundingCoverage) => {
      for (const part of anchor.coverage) {
        const window = windows.find((row) => row.id === part.windowId);
        const lot = window?.lots.find(
          (row) =>
            row.periodId === part.periodId && row.amountCents - row.usedCents >= part.amountCents,
        );
        if (!lot) {
          issue(
            allowanceId,
            first ?? purchase.date,
            'Recorded spending no longer matches its funding source. Review this allowance before moving money.',
            chain.map((row) => row.change.id),
          );
        } else lot.usedCents += part.amountCents;
      }
      result.purchases.set(purchase.id, anchor);
    };
    const unprotected: Purchase[] = [];
    for (const purchase of live) {
      const anchor = protectedById.get(purchase.id);
      if (
        anchor &&
        anchor.amountCents === purchase.amountCents &&
        anchor.date === purchase.date &&
        anchor.periodId === purchase.periodId
      ) {
        applyCoverage(purchase, anchor);
      } else unprotected.push(purchase);
    }
    unprotected.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    for (const purchase of unprotected) {
      const date = periodById.get(purchase.periodId)?.startDate;
      const window = windows.find(
        (row) => date && row.startDate <= date && (!row.nextDate || date < row.nextDate),
      );
      let needed = purchase.amountCents;
      const coverage: FundingCoverage['coverage'] = [];
      const persisted =
        purchase.allowanceCoverage &&
        purchase.allowanceCoverage.coveredCents + purchase.allowanceCoverage.directCents ===
          purchase.amountCents
          ? purchase.allowanceCoverage
          : null;
      const directFloor = persisted ? persisted.directCents : 0;
      for (const lot of window?.lots ?? []) {
        if (!date || (periodById.get(lot.periodId)?.startDate ?? '9999-12-31') > date) continue;
        const amountCents = Math.min(needed - directFloor, lot.amountCents - lot.usedCents);
        if (amountCents <= 0) continue;
        lot.usedCents += amountCents;
        needed -= amountCents;
        if (window) coverage.push({ windowId: window.id, periodId: lot.periodId, amountCents });
      }
      if (
        persisted &&
        (needed !== persisted.directCents ||
          (coverage.length > 0 && persisted.windowId !== window?.id))
      )
        issue(
          allowanceId,
          first ?? purchase.date,
          'Purchase funding has changed on another device. Review the funding history before continuing.',
          chain.map((row) => row.change.id),
        );
      result.purchases.set(purchase.id, {
        purchaseId: purchase.id,
        date: purchase.date,
        periodId: purchase.periodId,
        amountCents: purchase.amountCents,
        updatedAt: purchase.updatedAt,
        coverage,
        directCents: needed,
      });
    }
    for (const period of sortedPeriods) {
      if (!isFundingManaged(result, plan, allowanceId, period.id)) continue;
      const summary = result.periods.get(period.id) ?? {
        deductions: new Map(),
        direct: new Map(),
        releasedCents: 0,
      };
      const deduction = windows
        .flatMap((window) => window.lots)
        .filter((lot) => lot.periodId === period.id)
        .reduce((sum, lot) => sum + lot.amountCents, 0);
      summary.deductions.set(allowanceId, deduction);
      summary.direct.set(
        allowanceId,
        live
          .filter((row) => row.periodId === period.id)
          .reduce(
            (sum, row) => sum + (result.purchases.get(row.id)?.directCents ?? row.amountCents),
            0,
          ),
      );
      for (const window of windows) {
        if (window.nextDate === period.startDate && window.startDate >= (first ?? '9999-12-31'))
          summary.releasedCents += window.lots.reduce(
            (sum, lot) => sum + lot.amountCents - lot.usedCents,
            0,
          );
      }
      result.periods.set(period.id, summary);
    }
  }
  return result;
}

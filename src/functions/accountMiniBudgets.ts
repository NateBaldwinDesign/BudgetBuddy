import type { PlainDate } from './plainDate';

interface BudgetInput {
  id: string;
  kind: 'regular' | 'miniBudget';
  deleted: boolean;
  otherMoneyCents: number;
  otherMoneyAvailableDate?: PlainDate | null;
  otherMoneyExcludedPurchaseIds?: readonly string[];
}

export interface MiniBudgetSource {
  id: string;
  allowanceId: string;
  source: 'paycheck' | 'savings' | 'other';
  periodId: string | null;
  goalId: string | null;
  amountCents: number;
  transferredCents?: number;
  deleted: boolean;
  sourceKind?:
    | 'paycheckReservation'
    | 'manualSavings'
    | 'otherMoney'
    | 'linkedOpening'
    | 'linkedPlan'
    | 'linkedDeposit'
    | null;
  availableDate?: PlainDate | null;
  sourceRecordId?: string | null;
  savingsLinkId?: string | null;
  excludedPurchaseIds?: readonly string[];
  migrationState?: 'ready' | 'needsAvailability' | 'sourceReview';
}

interface PurchaseInput {
  id: string;
  allowanceId: string | null;
  periodId: string;
  date: PlainDate;
  amountCents: number;
  deleted: boolean;
}

interface PeriodInput {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
  deleted?: boolean;
}

interface LinkInput {
  id: string;
  allowanceId: string;
  goalId: string;
  linkedDate: PlainDate;
  unlinkedDate: PlainDate | null;
  preservedPurchaseIds: readonly string[];
  deleted: boolean;
}

interface PlanInput {
  id: string;
  goalId: string;
  periodId: string;
  amountCents: number;
  isTransferred: boolean;
  transferredCents?: number;
  transferredLots?: readonly { date: PlainDate; cents: number }[];
  date?: PlainDate;
  deleted: boolean;
}

interface ActivityInput {
  id: string;
  goalId: string;
  date: PlainDate;
  amountCents: number;
  deleted: boolean;
  miniBudgetAllowanceId?: string | null;
  miniBudgetPurchaseId?: string | null;
  miniBudgetReleaseId?: string | null;
}

interface ReleaseInput {
  id: string;
  allowanceId: string;
  date: PlainDate;
  amountCents: number;
  destination: 'paycheck' | 'savings';
  periodId: string | null;
  goalId: string | null;
  sources: readonly { fundingId: string; cents: number }[];
  deleted: boolean;
}

export interface MiniBudgetAccountingInput {
  allowances: readonly BudgetInput[];
  funding: readonly MiniBudgetSource[];
  purchases: readonly PurchaseInput[];
  payPeriods: readonly PeriodInput[];
  links?: readonly LinkInput[];
  releases?: readonly ReleaseInput[];
  savingsPlans?: readonly PlanInput[];
  savingsActivity?: readonly ActivityInput[];
  asOf?: PlainDate;
}

export interface SourceConsumption {
  fundingId: string;
  cents: number;
  actualSavingsCents: number;
  goalId: string | null;
  savingsLinkId: string | null;
}

export interface PurchaseCoverage {
  allowanceId: string;
  periodId: string;
  date: PlainDate;
  amountCents: number;
  directCents: number;
  sources: SourceConsumption[];
}

export interface SourceReserve {
  funding: MiniBudgetSource;
  availableDate: PlainDate | null;
  addedCents: number;
  consumedCents: number;
  releasedCents: number;
  detachedCents: number;
  remainingCents: number;
  actualRemainingCents: number;
}

export interface MiniBudgetAccounting {
  purchaseCoverage: Map<string, PurchaseCoverage>;
  releaseCoverage: Map<string, SourceConsumption[]>;
  reserves: Map<string, SourceReserve>;
  directByPeriod: Map<string, number>;
  reservationsByPeriod: Map<string, number>;
  releaseCreditsByPeriod: Map<string, number>;
  issues: string[];
}

const add = (map: Map<string, number>, id: string, cents: number) => {
  if (cents !== 0) map.set(id, (map.get(id) ?? 0) + cents);
};

/** Replays source lots, never a lifetime pot or a debt repaid by later deposits. */
export function accountMiniBudgets(input: MiniBudgetAccountingInput): MiniBudgetAccounting {
  const result: MiniBudgetAccounting = {
    purchaseCoverage: new Map(),
    releaseCoverage: new Map(),
    reserves: new Map(),
    directByPeriod: new Map(),
    reservationsByPeriod: new Map(),
    releaseCreditsByPeriod: new Map(),
    issues: [],
  };
  const asOf = input.asOf ?? '9999-12-31';
  const budgets = new Map(
    input.allowances
      .filter((row) => !row.deleted && row.kind === 'miniBudget')
      .map((row) => [row.id, row]),
  );
  const periods = new Map(
    input.payPeriods.filter((row) => !row.deleted).map((row) => [row.id, row]),
  );
  const plans = new Map((input.savingsPlans ?? []).map((row) => [row.id, row]));
  const sources = input.funding.filter((row) => !row.deleted && budgets.has(row.allowanceId));
  const referencedPeriodIds = new Set<string>();
  for (const source of sources) {
    if (source.source !== 'paycheck') continue;
    const periodId =
      source.sourceKind === 'linkedPlan'
        ? plans.get(source.sourceRecordId ?? '')?.periodId
        : source.periodId;
    if (periodId) referencedPeriodIds.add(periodId);
  }
  for (const purchase of input.purchases)
    if (!purchase.deleted && budgets.has(purchase.allowanceId ?? ''))
      referencedPeriodIds.add(purchase.periodId);
  for (const release of input.releases ?? [])
    if (!release.deleted && budgets.has(release.allowanceId) && release.periodId)
      referencedPeriodIds.add(release.periodId);
  const orderedPeriods = [...periods.values()]
    .filter((row) => referencedPeriodIds.has(row.id))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id));
  for (let index = 1; index < orderedPeriods.length; index += 1) {
    const previous = orderedPeriods[index - 1];
    const current = orderedPeriods[index];
    if (previous && current && previous.endDate >= current.startDate)
      result.issues.push(
        'Paycheck dates overlap. Correct the dates before using mini budget balances.',
      );
  }
  const links = new Map(
    (input.links ?? []).filter((row) => !row.deleted).map((row) => [row.id, row]),
  );
  const activeLinks = [...links.values()].filter((row) => row.unlinkedDate === null);
  if (
    new Set(activeLinks.map((row) => row.goalId)).size !== activeLinks.length ||
    new Set(activeLinks.map((row) => row.allowanceId)).size !== activeLinks.length
  )
    result.issues.push(
      'A savings goal or mini budget has more than one active link. Choose which link to keep.',
    );
  const activities = new Map((input.savingsActivity ?? []).map((row) => [row.id, row]));
  for (const budget of budgets.values()) {
    if (budget.otherMoneyCents > 0)
      sources.push({
        id: `other_${budget.id}`,
        allowanceId: budget.id,
        source: 'other',
        sourceKind: 'otherMoney',
        periodId: null,
        goalId: null,
        amountCents: budget.otherMoneyCents,
        deleted: false,
        availableDate: budget.otherMoneyAvailableDate ?? null,
        excludedPurchaseIds: budget.otherMoneyExcludedPurchaseIds ?? [],
      });
  }
  const sourceRecords = new Set<string>();
  for (const funding of sources) {
    let availableDate =
      funding.source === 'paycheck'
        ? (periods.get(funding.periodId ?? '')?.startDate ?? null)
        : (funding.availableDate ?? null);
    let amountCents = funding.amountCents;
    let actualCents = 0;
    const link = funding.savingsLinkId ? links.get(funding.savingsLinkId) : undefined;
    if (
      funding.savingsLinkId &&
      (!link || link.allowanceId !== funding.allowanceId || link.goalId !== funding.goalId)
    )
      result.issues.push(`Funding ${funding.id} has an invalid savings link. Review its source.`);
    if (funding.sourceKind === 'linkedPlan') {
      const plan = plans.get(funding.sourceRecordId ?? '');
      if (
        !plan ||
        plan.deleted ||
        plan.goalId !== funding.goalId ||
        plan.periodId !== funding.periodId
      ) {
        result.issues.push(`Funding ${funding.id} needs its matching savings plan.`);
        availableDate = null;
      } else {
        const transferred = plan.transferredCents ?? (plan.isTransferred ? plan.amountCents : 0);
        amountCents = link?.unlinkedDate
          ? funding.amountCents
          : Math.max(plan.amountCents, transferred);
        const activity = activities.get(plan.id);
        const actualDate = activity && !activity.deleted ? activity.date : plan.date;
        if (plan.transferredLots) {
          if (plan.transferredLots.reduce((sum, lot) => sum + lot.cents, 0) !== transferred)
            result.issues.push(
              `Funding ${funding.id} has inconsistent recorded savings transfers. Review its source.`,
            );
          actualCents = plan.transferredLots
            .filter((lot) => lot.date <= asOf)
            .reduce((sum, lot) => sum + lot.cents, 0);
        } else {
          actualCents = actualDate && actualDate > asOf ? 0 : transferred;
        }
        if (link?.unlinkedDate)
          actualCents = Math.min(amountCents, Math.max(funding.transferredCents ?? 0, actualCents));
        if (funding.availableDate && availableDate && funding.availableDate > availableDate)
          availableDate = funding.availableDate;
      }
    } else if (funding.sourceKind === 'linkedDeposit') {
      const activity = activities.get(funding.sourceRecordId ?? '');
      if (
        !activity ||
        activity.deleted ||
        activity.goalId !== funding.goalId ||
        activity.amountCents !== funding.amountCents ||
        activity.miniBudgetAllowanceId ||
        activity.miniBudgetPurchaseId ||
        activity.miniBudgetReleaseId
      ) {
        result.issues.push(`Funding ${funding.id} needs its matching additional savings deposit.`);
        availableDate = null;
      } else {
        actualCents = amountCents;
      }
    } else if (funding.sourceKind === 'linkedOpening') {
      actualCents = amountCents;
    } else if (funding.source === 'savings' && !availableDate) {
      const activity = activities.get(funding.id);
      if (
        activity &&
        !activity.deleted &&
        activity.goalId === funding.goalId &&
        activity.amountCents === -funding.amountCents
      )
        availableDate = activity.date;
    }
    if (funding.sourceRecordId) {
      const key = `${funding.sourceKind}:${funding.sourceRecordId}`;
      if (sourceRecords.has(key))
        result.issues.push(
          `Savings source ${funding.sourceRecordId} is claimed twice. Choose which funding entry to keep.`,
        );
      sourceRecords.add(key);
    }
    if (!Number.isSafeInteger(amountCents) || amountCents < 0)
      result.issues.push(`Funding ${funding.id} needs a valid amount.`);
    if (!availableDate || funding.migrationState === 'sourceReview')
      result.issues.push(`Funding ${funding.id} needs its availability date or source reviewed.`);
    const reserve: SourceReserve = {
      funding,
      availableDate,
      addedCents: amountCents,
      consumedCents: 0,
      releasedCents: 0,
      detachedCents: 0,
      remainingCents: amountCents,
      actualRemainingCents: actualCents,
    };
    result.reserves.set(funding.id, reserve);
    if (funding.source === 'paycheck' && funding.sourceKind !== 'linkedPlan' && funding.periodId)
      add(result.reservationsByPeriod, funding.periodId, amountCents);
  }
  const sortedSources = [...result.reserves.values()].sort(
    (a, b) =>
      (a.availableDate ?? '9999-12-31').localeCompare(b.availableDate ?? '9999-12-31') ||
      a.funding.id.localeCompare(b.funding.id),
  );
  const isAvailable = (reserve: SourceReserve, date: PlainDate) => {
    const link = reserve.funding.savingsLinkId
      ? links.get(reserve.funding.savingsLinkId)
      : undefined;
    return (
      reserve.availableDate !== null &&
      reserve.availableDate <= date &&
      (!reserve.funding.savingsLinkId || link !== undefined) &&
      (!link?.unlinkedDate || date <= link.unlinkedDate)
    );
  };
  const consume = (reserve: SourceReserve, cents: number): SourceConsumption => {
    const actualSavingsCents = Math.min(cents, reserve.actualRemainingCents);
    reserve.remainingCents -= cents;
    reserve.actualRemainingCents -= actualSavingsCents;
    return {
      fundingId: reserve.funding.id,
      cents,
      actualSavingsCents,
      goalId: reserve.funding.savingsLinkId ? reserve.funding.goalId : null,
      savingsLinkId: reserve.funding.savingsLinkId ?? null,
    };
  };
  const events = [
    ...input.purchases
      .filter((row) => !row.deleted && budgets.has(row.allowanceId ?? '') && row.date <= asOf)
      .map((row) => ({ kind: 'purchase' as const, row })),
    ...(input.releases ?? [])
      .filter((row) => !row.deleted && budgets.has(row.allowanceId) && row.date <= asOf)
      .map((row) => ({ kind: 'release' as const, row })),
  ].sort(
    (a, b) =>
      a.row.date.localeCompare(b.row.date) ||
      (a.kind === b.kind ? a.row.id.localeCompare(b.row.id) : a.kind === 'purchase' ? -1 : 1),
  );
  for (const event of events) {
    if (event.kind === 'purchase') {
      const purchase = event.row;
      const period = periods.get(purchase.periodId);
      if (!period || purchase.date < period.startDate || purchase.date > period.endDate)
        result.issues.push(`Purchase ${purchase.id} needs a paycheck matching its date.`);
      let directCents = purchase.amountCents;
      const consumed: SourceConsumption[] = [];
      for (const reserve of sortedSources) {
        const link = reserve.funding.savingsLinkId
          ? links.get(reserve.funding.savingsLinkId)
          : undefined;
        if (directCents <= 0) break;
        if (
          reserve.funding.allowanceId !== purchase.allowanceId ||
          !isAvailable(reserve, purchase.date) ||
          reserve.funding.excludedPurchaseIds?.includes(purchase.id) ||
          (link?.unlinkedDate &&
            link.unlinkedDate <= asOf &&
            !link.preservedPurchaseIds.includes(purchase.id))
        )
          continue;
        const cents = Math.min(reserve.remainingCents, directCents);
        if (cents <= 0) continue;
        consumed.push(consume(reserve, cents));
        reserve.consumedCents += cents;
        directCents -= cents;
      }
      result.purchaseCoverage.set(purchase.id, {
        allowanceId: purchase.allowanceId ?? '',
        periodId: purchase.periodId,
        date: purchase.date,
        amountCents: purchase.amountCents,
        directCents,
        sources: consumed,
      });
      add(result.directByPeriod, purchase.periodId, directCents);
    } else {
      const release = event.row;
      const period = periods.get(release.periodId ?? '');
      const seen = new Set<string>();
      const allocations = release.sources.map((source) => ({
        source,
        reserve: result.reserves.get(source.fundingId),
      }));
      const isValid =
        release.sources.reduce((sum, source) => sum + source.cents, 0) === release.amountCents &&
        (release.destination !== 'paycheck' ||
          (period && release.date >= period.startDate && release.date <= period.endDate)) &&
        allocations.every(({ source, reserve }) => {
          if (seen.has(source.fundingId)) return false;
          seen.add(source.fundingId);
          return (
            Number.isSafeInteger(source.cents) &&
            source.cents > 0 &&
            reserve &&
            reserve.funding.allowanceId === release.allowanceId &&
            isAvailable(reserve, release.date) &&
            reserve.remainingCents >= source.cents &&
            (release.destination !== 'savings' ||
              (reserve.funding.source === 'savings' &&
                !reserve.funding.savingsLinkId &&
                reserve.funding.goalId === release.goalId))
          );
        });
      if (!isValid) {
        result.issues.push(
          `Release ${release.id} is not backed by available reserve. Correct its sources or amount.`,
        );
        continue;
      }
      const consumed: SourceConsumption[] = [];
      for (const { source, reserve } of allocations) {
        if (!reserve) continue;
        consumed.push(consume(reserve, source.cents));
        reserve.releasedCents += source.cents;
      }
      result.releaseCoverage.set(release.id, consumed);
      if (release.destination === 'paycheck' && release.periodId)
        add(result.releaseCreditsByPeriod, release.periodId, release.amountCents);
    }
  }
  for (const reserve of result.reserves.values()) {
    const link = reserve.funding.savingsLinkId
      ? links.get(reserve.funding.savingsLinkId)
      : undefined;
    if (link?.unlinkedDate && link.unlinkedDate <= asOf) {
      if (reserve.funding.sourceKind === 'linkedPlan') {
        const plan = plans.get(reserve.funding.sourceRecordId ?? '');
        const retainedCents =
          plan && !plan.deleted
            ? Math.max(
                plan.amountCents,
                plan.transferredCents ?? (plan.isTransferred ? plan.amountCents : 0),
              )
            : 0;
        if (retainedCents < reserve.consumedCents + reserve.releasedCents)
          result.issues.push(
            `Savings plan ${reserve.funding.sourceRecordId} no longer backs its historical mini budget use. Restore the used amount or correct its source.`,
          );
      }
      reserve.detachedCents = reserve.remainingCents;
      reserve.remainingCents = 0;
      reserve.actualRemainingCents = 0;
    }
  }
  return result;
}

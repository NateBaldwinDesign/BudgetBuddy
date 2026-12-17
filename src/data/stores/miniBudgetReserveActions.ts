import Dexie, { type Transaction } from 'dexie';
import { accountMiniBudgets } from '../../functions/accountMiniBudgets';
import { createId } from '../../functions/createId';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import {
  ENTITY_SCHEMAS,
  PlainDateSchema,
  type EntityInput,
  type EntityName,
  type EntityOf,
} from '../schemas';
import { getDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { ENTITY_STORES } from './entityStores';

export const MINI_BUDGET_FINANCE_TABLES = [
  'allowances',
  'spendingLimits',
  'settings',
  'allowanceFundingChanges',
  'miniBudgetFunding',
  'miniBudgetSavingsLinks',
  'miniBudgetReleases',
  'purchases',
  'payPeriods',
  'savingsPlans',
  'savingsActivity',
  'savingsGoals',
] as const satisfies readonly EntityName[];
const FINANCE_TABLES = MINI_BUDGET_FINANCE_TABLES;
const accountingTransactions = new WeakSet<object>();

/** Existing savings actions defer their UI publication until the accounting transaction commits. */
export function publishFinanceChange(work: () => void): void {
  let owner: Transaction | undefined = Dexie.currentTransaction;
  while (owner) {
    if (accountingTransactions.has(owner)) return;
    owner = owner.parent;
  }
  const transaction = Dexie.currentTransaction;
  if (transaction) transaction.on('complete', work);
  else work();
}

export async function readFinanceRows<Name extends EntityName>(
  name: Name,
): Promise<EntityOf<Name>[]> {
  const rows = new Map<string, unknown>();
  for (const row of Object.values(ENTITY_STORES[name].getState().byId)) rows.set(row.id, row);
  for (const row of await getDatabase().entityTable(name).toArray()) rows.set(row.id, row);
  return [...rows.values()].map((row) => {
    const parsed = ENTITY_SCHEMAS[name].safeParse(row);
    if (!parsed.success)
      throw new Error('Saved financial information needs attention before changing this budget.');
    return parsed.data as EntityOf<Name>;
  });
}

export async function readMiniBudgetAccounting(asOf?: PlainDate) {
  return accountMiniBudgets({
    allowances: await readFinanceRows('allowances'),
    funding: await readFinanceRows('miniBudgetFunding'),
    purchases: await readFinanceRows('purchases'),
    payPeriods: await readFinanceRows('payPeriods'),
    links: await readFinanceRows('miniBudgetSavingsLinks'),
    releases: await readFinanceRows('miniBudgetReleases'),
    savingsPlans: await readFinanceRows('savingsPlans'),
    savingsActivity: await readFinanceRows('savingsActivity'),
    ...(asOf ? { asOf } : {}),
  });
}

function assertAmount(amountCents: number): void {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0)
    throw new Error('Enter an amount greater than zero.');
}

function assertDate(date: PlainDate): void {
  if (!PlainDateSchema.safeParse(date).success) throw new Error('Enter a valid date.');
}

async function requireBudget(id: string) {
  const budget = (await readFinanceRows('allowances')).find((row) => row.id === id);
  if (!budget || budget.deleted || budget.kind !== 'miniBudget')
    throw new Error('Pick an existing mini budget.');
  return budget;
}

async function requireGoal(id: string) {
  const goal = (await readFinanceRows('savingsGoals')).find((row) => row.id === id);
  if (!goal || goal.deleted) throw new Error('Pick an existing savings goal.');
  return goal;
}

export async function excludedMiniBudgetPurchaseIds(allowanceId: string): Promise<string[]> {
  return (await readFinanceRows('purchases'))
    .filter((row) => !row.deleted && row.allowanceId === allowanceId)
    .map((row) => row.id)
    .sort();
}

export async function writeFinanceRow<Name extends EntityName>(
  name: Name,
  input: EntityInput<Name>,
) {
  return saveEntity(name, input);
}

async function reconcileInTransaction(allowanceIds?: ReadonlySet<string>): Promise<void> {
  const input = {
    allowances: (await readFinanceRows('allowances')).filter(
      (row) => !allowanceIds || allowanceIds.has(row.id),
    ),
    funding: await readFinanceRows('miniBudgetFunding'),
    purchases: await readFinanceRows('purchases'),
    payPeriods: await readFinanceRows('payPeriods'),
    links: (await readFinanceRows('miniBudgetSavingsLinks')).filter(
      (row) => !allowanceIds || allowanceIds.has(row.allowanceId),
    ),
    releases: await readFinanceRows('miniBudgetReleases'),
    savingsPlans: await readFinanceRows('savingsPlans'),
    savingsActivity: await readFinanceRows('savingsActivity'),
    asOf: todayPlainDate(),
  };
  const result = accountMiniBudgets(input);
  const forecast = accountMiniBudgets({ ...input, asOf: '9999-12-31' });
  if (forecast.issues.length) throw new Error(forecast.issues.join(' '));
  if (result.issues.length) throw new Error(result.issues.join(' '));
  const activity = await readFinanceRows('savingsActivity');
  const goals = new Map((await readFinanceRows('savingsGoals')).map((row) => [row.id, row]));
  for (const link of input.links) {
    if (link.deleted || link.unlinkedDate) continue;
    const goal = goals.get(link.goalId);
    if (!goal || goal.deleted)
      throw new Error('Restore the linked savings goal before changing this mini budget.');
  }
  const desired = new Map<string, EntityInput<'savingsActivity'>>();
  for (const [purchaseId, coverage] of result.purchaseCoverage) {
    for (const source of coverage.sources) {
      if (!source.savingsLinkId || !source.goalId || !source.actualSavingsCents) continue;
      const id = `mini_buy_${purchaseId}_${source.savingsLinkId}`;
      const previous = desired.get(id);
      desired.set(id, {
        id,
        goalId: source.goalId,
        date: coverage.date,
        periodId: coverage.periodId,
        amountCents: (previous?.amountCents ?? 0) - source.actualSavingsCents,
        note: 'Mini budget purchase',
        miniBudgetAllowanceId: coverage.allowanceId,
        miniBudgetPurchaseId: purchaseId,
        miniBudgetReleaseId: null,
        savingsLinkId: source.savingsLinkId,
        deleted: false,
      });
    }
  }
  const releases = (await readFinanceRows('miniBudgetReleases')).filter(
    (row) => !row.deleted && row.date <= todayPlainDate(),
  );
  const funding = new Map((await readFinanceRows('miniBudgetFunding')).map((row) => [row.id, row]));
  for (const release of releases.sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  )) {
    if (allowanceIds && !allowanceIds.has(release.allowanceId)) continue;
    for (const allocation of result.releaseCoverage.get(release.id) ?? []) {
      const source =
        funding.get(allocation.fundingId) ?? result.reserves.get(allocation.fundingId)?.funding;
      if (!source) throw new Error('A release source is missing. Resolve this release first.');
      let amountCents = 0;
      if (release.destination === 'savings') amountCents = allocation.cents;
      else amountCents = -allocation.actualSavingsCents;
      const goalId = release.destination === 'savings' ? release.goalId : source.goalId;
      if (!goalId || !amountCents) continue;
      const id = `mini_release_${release.id}_${goalId}`;
      desired.set(id, {
        id,
        goalId,
        date: release.date,
        periodId: release.periodId,
        amountCents: (desired.get(id)?.amountCents ?? 0) + amountCents,
        note:
          release.destination === 'savings'
            ? 'Mini budget money returned'
            : 'Mini budget reserve released',
        miniBudgetAllowanceId: release.allowanceId,
        miniBudgetPurchaseId: null,
        miniBudgetReleaseId: release.id,
        savingsLinkId: source.savingsLinkId ?? null,
        deleted: false,
      });
    }
  }
  const generated = activity.filter(
    (row) =>
      (row.miniBudgetPurchaseId || row.miniBudgetReleaseId) &&
      (!allowanceIds || (row.miniBudgetAllowanceId && allowanceIds.has(row.miniBudgetAllowanceId))),
  );
  const previousById = new Map(generated.map((row) => [row.id, row]));
  for (const previous of generated)
    if (!desired.has(previous.id))
      desired.set(previous.id, { ...previous, amountCents: 0, deleted: true });
  const deltas = new Map<string, number>();
  for (const [id, next] of desired) {
    const previous = previousById.get(id);
    const before = previous && !previous.deleted ? previous.amountCents : 0;
    const after = next.deleted ? 0 : next.amountCents;
    if (
      previous &&
      before === after &&
      previous.deleted === next.deleted &&
      previous.date === next.date &&
      previous.periodId === next.periodId
    )
      continue;
    if (!previous && after === 0) continue;
    const goal = goals.get(next.goalId);
    if (!goal || goal.deleted)
      throw new Error('Restore the savings goal before changing its mini budget spending.');
    deltas.set(next.goalId, (deltas.get(next.goalId) ?? 0) + after - before);
    await saveEntity('savingsActivity', next);
  }
  for (const [id, delta] of deltas) {
    if (!delta) continue;
    const goal = goals.get(id);
    if (!goal)
      throw new Error('Restore the savings goal before changing its mini budget spending.');
    if (goal.balanceCents + delta < 0)
      throw new Error('This change would spend savings that are no longer available.');
    await saveEntity('savingsGoals', { ...goal, balanceCents: goal.balanceCents + delta });
  }
}

/** One transaction for the explicit action, generated ledger deltas, and outbox. */
export async function withMiniBudgetAccounting<T>(
  work: () => Promise<T>,
  reconcileAll = false,
): Promise<T> {
  const database = getDatabase();
  const outer = Dexie.currentTransaction;
  if (outer) return work();
  const saved = await database.transaction(
    'rw',
    [...FINANCE_TABLES.map((name) => database.entityTable(name)), database.outbox],
    async () => {
      const transaction = Dexie.currentTransaction;
      if (transaction) accountingTransactions.add(transaction);
      const before = new Map<EntityName, Map<string, string>>();
      for (const name of FINANCE_TABLES)
        before.set(
          name,
          new Map((await readFinanceRows(name)).map((row) => [row.id, JSON.stringify(row)])),
        );
      const value = await work();
      await syncLinkedSavingsSources();
      const affected = new Set<string>();
      for (const name of FINANCE_TABLES) {
        for (const row of await readFinanceRows(name)) {
          if (before.get(name)?.get(row.id) === JSON.stringify(row)) continue;
          if (name === 'allowances') affected.add(row.id);
          if ('allowanceId' in row && typeof row.allowanceId === 'string')
            affected.add(row.allowanceId);
          if ('goalId' in row && typeof row.goalId === 'string')
            for (const link of await readFinanceRows('miniBudgetSavingsLinks'))
              if (link.goalId === row.goalId) affected.add(link.allowanceId);
          if (name === 'purchases') {
            const previous = before.get(name)?.get(row.id);
            if (previous) {
              const original = JSON.parse(previous) as EntityOf<'purchases'>;
              if (original.allowanceId) affected.add(original.allowanceId);
            }
          }
        }
      }
      await reconcileInTransaction(reconcileAll ? undefined : affected);
      const writeOrder = new Map(
        (await database.outbox.toArray()).map((row, index) => [
          `${row.entity}:${row.entityId}`,
          index,
        ]),
      );
      const rows = await Promise.all(
        FINANCE_TABLES.map(
          async (name) =>
            [
              name,
              (await readFinanceRows(name))
                .filter((row) => before.get(name)?.get(row.id) !== JSON.stringify(row))
                .sort(
                  (a, b) =>
                    (writeOrder.get(`${name}:${a.id}`) ?? 0) -
                    (writeOrder.get(`${name}:${b.id}`) ?? 0),
                ),
            ] as const,
        ),
      );
      return { value, rows };
    },
  );
  for (const [name, rows] of saved.rows) {
    const store = ENTITY_STORES[name];
    const updates = Object.fromEntries(rows.map((row) => [row.id, row]));
    (store.setState as (state: { byId: Record<string, unknown> }) => void)({
      byId: { ...store.getState().byId, ...updates },
    });
  }
  return saved.value;
}

/** Called after validated sync/load and when future recorded events become due. */
export async function reconcileMiniBudgetSavings(): Promise<void> {
  await withMiniBudgetAccounting(async () => {}, true);
}

export async function linkMiniBudgetSavings(
  allowanceId: string,
  goalId: string,
  today: PlainDate,
): Promise<string> {
  assertDate(today);
  return withMiniBudgetAccounting(async () => {
    await requireBudget(allowanceId);
    const goal = await requireGoal(goalId);
    const links = await readFinanceRows('miniBudgetSavingsLinks');
    if (
      links.some(
        (row) =>
          !row.deleted &&
          !row.unlinkedDate &&
          (row.allowanceId === allowanceId || row.goalId === goalId),
      )
    )
      throw new Error('Each mini budget and dedicated savings goal can have only one active link.');
    const id = createId();
    const openingId = `mini_open_${id}`;
    const exclusions = await excludedMiniBudgetPurchaseIds(allowanceId);
    const plans = (await readFinanceRows('savingsPlans')).filter(
      (row) => !row.deleted && row.goalId === goalId,
    );
    const activity = await readFinanceRows('savingsActivity');
    const actual = new Map(activity.filter((row) => !row.deleted).map((row) => [row.id, row]));
    let committed = 0;
    for (const plan of plans) {
      const backing =
        actual.get(plan.id)?.amountCents ??
        plan.transferredCents ??
        (plan.isTransferred ? plan.amountCents : 0);
      committed += Math.max(0, backing);
      if (Math.max(plan.amountCents, backing) === 0) continue;
      await saveEntity('miniBudgetFunding', {
        id: `mini_plan_${id}_${plan.id}`,
        allowanceId,
        goalId,
        periodId: plan.periodId,
        source: 'savings',
        sourceKind: 'linkedPlan',
        sourceRecordId: plan.id,
        savingsLinkId: id,
        amountCents: Math.max(plan.amountCents, backing),
        availableDate: today,
        excludedPurchaseIds: exclusions,
        migrationState: 'ready',
      });
    }
    if (committed > goal.balanceCents)
      throw new Error(
        'Existing savings transfers overlap spent money. Review this goal before linking.',
      );
    await saveEntity('miniBudgetSavingsLinks', {
      id,
      allowanceId,
      goalId,
      linkedDate: today,
      unlinkedDate: null,
      preservedPurchaseIds: [],
      openingFundingId: goal.balanceCents > committed ? openingId : null,
    });
    if (goal.balanceCents > committed)
      await saveEntity('miniBudgetFunding', {
        id: openingId,
        allowanceId,
        goalId,
        periodId: null,
        source: 'savings',
        sourceKind: 'linkedOpening',
        sourceRecordId: null,
        savingsLinkId: id,
        amountCents: goal.balanceCents - committed,
        availableDate: today,
        excludedPurchaseIds: exclusions,
        migrationState: 'ready',
      });
    return id;
  });
}

export async function unlinkMiniBudgetSavings(linkId: string, today: PlainDate): Promise<void> {
  assertDate(today);
  await withMiniBudgetAccounting(async () => {
    const link = (await readFinanceRows('miniBudgetSavingsLinks')).find((row) => row.id === linkId);
    if (!link || link.deleted || link.unlinkedDate) return;
    if (today < link.linkedDate) throw new Error('Pick a date on or after linking this goal.');
    const cutoff = today < todayPlainDate() ? today : todayPlainDate();
    const preservedPurchaseIds = (await readFinanceRows('purchases'))
      .filter((row) => !row.deleted && row.allowanceId === link.allowanceId && row.date <= cutoff)
      .map((row) => row.id)
      .sort();
    const accounting = await readMiniBudgetAccounting(cutoff);
    for (const source of await readFinanceRows('miniBudgetFunding')) {
      if (source.deleted || source.savingsLinkId !== link.id || source.sourceKind !== 'linkedPlan')
        continue;
      const reserve = accounting.reserves.get(source.id);
      if (!reserve) continue;
      const actualConsumed = [...accounting.purchaseCoverage.values()].reduce(
        (sum, row) =>
          sum +
          row.sources
            .filter((part) => part.fundingId === source.id)
            .reduce((total, part) => total + part.actualSavingsCents, 0),
        0,
      );
      const actualReleased = [...accounting.releaseCoverage.values()].reduce(
        (sum, row) =>
          sum +
          row
            .filter((part) => part.fundingId === source.id)
            .reduce((total, part) => total + part.actualSavingsCents, 0),
        0,
      );
      await saveEntity('miniBudgetFunding', {
        ...source,
        amountCents: reserve.addedCents,
        transferredCents: reserve.actualRemainingCents + actualConsumed + actualReleased,
      });
    }
    await saveEntity('miniBudgetSavingsLinks', {
      ...link,
      unlinkedDate: today,
      preservedPurchaseIds,
    });
  });
}

export async function addMiniBudgetOtherMoney(
  allowanceId: string,
  amountCents: number,
  date: PlainDate,
): Promise<string> {
  assertAmount(amountCents);
  assertDate(date);
  return withMiniBudgetAccounting(async () => {
    await requireBudget(allowanceId);
    const id = createId();
    await saveEntity('miniBudgetFunding', {
      id,
      allowanceId,
      source: 'other',
      sourceKind: 'otherMoney',
      amountCents,
      availableDate: date,
      periodId: null,
      goalId: null,
      sourceRecordId: null,
      savingsLinkId: null,
      excludedPurchaseIds: await excludedMiniBudgetPurchaseIds(allowanceId),
      migrationState: 'ready',
    });
    return id;
  });
}

export async function setMiniBudgetFundingAvailability(
  id: string,
  date: PlainDate,
  allowEarlierPurchases = false,
): Promise<void> {
  assertDate(date);
  await withMiniBudgetAccounting(async () => {
    const source = (await readFinanceRows('miniBudgetFunding')).find((row) => row.id === id);
    if (!source && id.startsWith('other_')) {
      const budget = await requireBudget(id.slice('other_'.length));
      if (budget.otherMoneyCents <= 0) throw new Error('Pick an existing money entry.');
      await saveEntity('allowances', {
        ...budget,
        otherMoneyAvailableDate: date,
        otherMoneyExcludedPurchaseIds: allowEarlierPurchases
          ? []
          : await excludedMiniBudgetPurchaseIds(budget.id),
      });
      return;
    }
    if (!source || source.deleted) throw new Error('Pick an existing money entry.');
    await saveEntity('miniBudgetFunding', {
      ...source,
      availableDate: date,
      migrationState: 'ready',
      excludedPurchaseIds: allowEarlierPurchases
        ? []
        : await excludedMiniBudgetPurchaseIds(source.allowanceId),
    });
  });
}

export async function releaseMiniBudgetReserve(
  allowanceId: string,
  amountCents: number,
  date: PlainDate,
  destination: { periodId: string } | { goalId: string },
): Promise<string> {
  assertAmount(amountCents);
  assertDate(date);
  return withMiniBudgetAccounting(async () => {
    await requireBudget(allowanceId);
    if ('periodId' in destination) {
      const period = (await readFinanceRows('payPeriods')).find(
        (row) => row.id === destination.periodId && !row.deleted,
      );
      if (
        !period ||
        period.endDate < todayPlainDate() ||
        period.status === 'closed' ||
        date < period.startDate ||
        date > period.endDate
      )
        throw new Error('Pick a date inside a current or future paycheck.');
    } else await requireGoal(destination.goalId);
    const result = await readMiniBudgetAccounting(date);
    if (result.issues.length) throw new Error(result.issues.join(' '));
    const funding = new Map(
      (await readFinanceRows('miniBudgetFunding')).map((row) => [row.id, row]),
    );
    const sources: { fundingId: string; cents: number }[] = [];
    let remaining = amountCents;
    const reserves = [...result.reserves.entries()].sort(
      (a, b) =>
        (a[1].availableDate ?? '').localeCompare(b[1].availableDate ?? '') ||
        a[0].localeCompare(b[0]),
    );
    for (const [id, reserve] of reserves) {
      const source = funding.get(id) ?? reserve.funding;
      if (
        source.allowanceId !== allowanceId ||
        !reserve.availableDate ||
        reserve.availableDate > date ||
        reserve.remainingCents <= 0
      )
        continue;
      if (
        'goalId' in destination &&
        (source.sourceKind !== 'manualSavings' || source.goalId !== destination.goalId)
      )
        continue;
      const cents = Math.min(remaining, reserve.remainingCents);
      if (cents) sources.push({ fundingId: id, cents });
      remaining -= cents;
      if (!remaining) break;
    }
    if (remaining) throw new Error('There is not enough available reserve for this release.');
    const id = createId();
    await saveEntity('miniBudgetReleases', {
      id,
      allowanceId,
      amountCents,
      date,
      sources,
      destination: 'periodId' in destination ? 'paycheck' : 'savings',
      periodId: 'periodId' in destination ? destination.periodId : null,
      goalId: 'goalId' in destination ? destination.goalId : null,
    });
    return id;
  });
}

/** A plan is represented once, whether edited from Savings or the mini budget. */
export async function syncLinkedSavingsSources(): Promise<void> {
  const links = (await readFinanceRows('miniBudgetSavingsLinks')).filter(
    (row) => !row.deleted && !row.unlinkedDate,
  );
  const funding = await readFinanceRows('miniBudgetFunding');
  const plans = await readFinanceRows('savingsPlans');
  for (const link of links) {
    for (const plan of plans.filter((row) => row.goalId === link.goalId)) {
      const existing = funding.find(
        (row) =>
          row.savingsLinkId === link.id &&
          row.sourceRecordId === plan.id &&
          row.sourceKind === 'linkedPlan',
      );
      if ((plan.deleted || plan.amountCents === 0) && !existing) continue;
      const amountCents = Math.max(
        plan.amountCents,
        plan.transferredCents ?? (plan.isTransferred ? plan.amountCents : 0),
      );
      if (existing && existing.amountCents === amountCents && existing.deleted === plan.deleted)
        continue;
      const period = (await readFinanceRows('payPeriods')).find(
        (row) => row.id === plan.periodId && !row.deleted,
      );
      const isNewLeftover = !existing && plan.id === `leftover_${plan.periodId}`;
      await saveEntity('miniBudgetFunding', {
        ...existing,
        id: existing?.id ?? `mini_plan_${link.id}_${plan.id}`,
        allowanceId: link.allowanceId,
        goalId: link.goalId,
        source: 'savings',
        periodId: plan.periodId,
        sourceKind: 'linkedPlan',
        sourceRecordId: plan.id,
        savingsLinkId: link.id,
        amountCents: amountCents || existing?.amountCents || 1,
        availableDate:
          existing?.availableDate ?? (isNewLeftover ? period?.endDate : period?.startDate) ?? null,
        excludedPurchaseIds:
          existing?.excludedPurchaseIds ??
          (isNewLeftover ? await excludedMiniBudgetPurchaseIds(link.allowanceId) : []),
        migrationState: 'ready',
        deleted: plan.deleted || amountCents === 0,
      });
    }
  }
}

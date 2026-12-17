import {
  AllowanceFundingChangeSchema,
  ENTITY_SCHEMAS,
  type AllowanceFundingChange,
  type EntityName,
} from '../schemas';
import { getDatabase, type BudgetDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { createId } from '../../functions/createId';
import { isPlainDate, todayPlainDate, type PlainDate } from '../../functions/plainDate';
import type { MonthlyPlan } from '../../functions/monthlyAllowances';
import {
  resolveAllowanceFunding,
  type FundingWindow,
} from '../../functions/resolveAllowanceFunding';
import { totalLimitsForPeriod } from '../../functions/totalLimitsForPeriod';
import { totalOverspentForPeriod } from '../../functions/totalOverspentForPeriod';
import { ENTITY_STORES, useAllowanceFundingChangesStore } from './entityStores';

const TABLES = [
  'allowances',
  'payPeriods',
  'purchases',
  'spendingLimits',
  'allowanceFundingChanges',
  'settings',
  'incomeEntries',
] as const satisfies readonly EntityName[];
interface Options {
  database?: BudgetDatabase;
  today?: PlainDate;
  resolvingConflictIds?: readonly string[];
}
export interface FundingMoveRequest {
  allowanceIds: readonly string[];
  destinationPeriodId: string;
  scope: 'once' | 'future';
  sourceWindowIds?: Readonly<Record<string, string>>;
  resolves?: readonly string[];
}
export interface FundingMoveImpact {
  periodId: string;
  date: PlainDate;
  allowancesBeforeCents: number;
  allowancesAfterCents: number;
  carryoverChangeCents: number;
  remainingChangeCents: number;
}
export interface FundingMovePreview {
  id: string;
  revision: string;
  request: FundingMoveRequest;
  proposal: AllowanceFundingChange['proposal'];
  impacts: FundingMoveImpact[];
  nextDates: Record<string, PlainDate[]>;
}
async function readSnapshot(database: BudgetDatabase) {
  const read = async <Name extends (typeof TABLES)[number]>(name: Name) =>
    (await database.entityTable(name).toArray())
      .map((row) => {
        const parsed = ENTITY_SCHEMAS[name].safeParse(row);
        if (!parsed.success)
          throw new Error(`Stored ${name} needs attention before moving funding.`);
        return parsed.data as typeof row;
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  return {
    allowances: await read('allowances'),
    periods: (await read('payPeriods')).filter((row) => !row.deleted),
    purchases: await read('purchases'),
    limits: await read('spendingLimits'),
    changes: await read('allowanceFundingChanges'),
    settings: await read('settings'),
    oldRolloverPeriodIds: (await database.incomeEntries.toArray())
      .filter((row) => !row.deleted && row.id.startsWith('rollover_'))
      .map((row) => row.periodId),
  };
}
type FundingSnapshot = Awaited<ReturnType<typeof readSnapshot>>;
function makePlan(snapshot: FundingSnapshot): MonthlyPlan {
  const tracking = snapshot.settings.find(
    (row) => !row.deleted && row.id === 'budgetStartDate',
  )?.value;
  return {
    periods: snapshot.periods,
    monthlyIds: new Set(
      snapshot.allowances
        .filter((row) => !row.deleted && row.frequency === 'month' && row.kind === 'regular')
        .map((row) => row.id),
    ),
    paycheckById: new Map(snapshot.allowances.map((row) => [row.id, row.monthPaycheck])),
    fundingChanges: snapshot.changes,
    purchases: snapshot.purchases,
    ...(tracking && isPlainDate(tracking) ? { trackingStartDate: tracking } : {}),
  };
}
function eligiblePeriod(snapshot: FundingSnapshot, id: string, today: PlainDate) {
  const period = snapshot.periods.find((row) => row.id === id);
  if (!period || period.status !== 'open' || period.endDate < today)
    throw new Error(
      'Choose a current open or future paycheck. Earlier and closed paychecks cannot move funding.',
    );
  if (snapshot.periods.some((row) => row.id !== id && row.startDate === period.startDate))
    throw new Error('Two paychecks have the same date. Review the paycheck calendar first.');
  return period;
}
function buildPreview(
  snapshot: FundingSnapshot,
  request: FundingMoveRequest,
  today: PlainDate,
  id: string,
): FundingMovePreview {
  if (
    request.allowanceIds.length === 0 ||
    new Set(request.allowanceIds).size !== request.allowanceIds.length
  )
    throw new Error('Select each allowance once.');
  const destination = eligiblePeriod(snapshot, request.destinationPeriodId, today);
  const plan = makePlan(snapshot);
  if (!plan.trackingStartDate)
    throw new Error('Confirm your budget start in Paycheck → Allowances before moving funding.');
  const before = resolveAllowanceFunding(snapshot.limits, snapshot.purchases, plan);
  const unresolved = before.issues.filter((row) => request.allowanceIds.includes(row.allowanceId));
  const resolves = [...(request.resolves ?? [])];
  if (unresolved.some((row) => row.changeIds.some((changeId) => !resolves.includes(changeId))))
    throw new Error(unresolved.map((row) => row.message).join(' '));
  const destinationMonth = destination.startDate.slice(0, 7);
  const sameMonth = snapshot.periods
    .filter((row) => row.startDate.slice(0, 7) === destinationMonth)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const index = sameMonth.findIndex((row) => row.id === destination.id);
  const placement = index === 0 ? 'first' : index === 1 ? 'second' : 'last';
  const entries: AllowanceFundingChange['proposal']['entries'] = [];
  let effectiveDate = destination.startDate;
  for (const allowanceId of request.allowanceIds) {
    const allowance = snapshot.allowances.find(
      (row) => row.id === allowanceId && !row.deleted && !row.archived,
    );
    if (
      !allowance ||
      allowance.kind !== 'regular' ||
      allowance.frequency !== 'month' ||
      allowance.monthPaycheck === 'split'
    )
      throw new Error('Choose an active monthly allowance funded by one paycheck.');
    const specified = request.sourceWindowIds?.[allowanceId];
    const sourceWindow = before.windows.find(
      (row) =>
        row.allowanceId === allowanceId &&
        (specified ? row.id === specified : row.month === destinationMonth),
    );
    if (!sourceWindow) throw new Error(`${allowance.name}: its source funding window is missing.`);
    const source = eligiblePeriod(snapshot, sourceWindow.periodId, today);
    if (source.id === destination.id && resolves.length === 0)
      throw new Error(
        `${allowance.name} is already funded by this paycheck. Choose another funding window or destination.`,
      );
    effectiveDate = source.startDate < effectiveDate ? source.startDate : effectiveDate;
    const windowIndex = before.windows
      .filter((row) => row.allowanceId === allowanceId)
      .indexOf(sourceWindow);
    const allowanceWindows = before.windows.filter((row) => row.allowanceId === allowanceId);
    const previous = allowanceWindows[windowIndex - 1];
    const next = allowanceWindows[windowIndex + 1];
    if (
      (previous && destination.startDate <= previous.startDate) ||
      (next && destination.startDate >= next.startDate)
    )
      throw new Error(
        `${allowance.name} already has neighboring funding there. Choose another paycheck; funding cannot be combined.`,
      );
    if (request.scope === 'future' && sourceWindow.month !== destinationMonth)
      throw new Error(
        'For a cross-month move, choose Just this funding. A recurring move must stay in its funding month.',
      );
    const protectedPurchases = snapshot.purchases
      .filter((row) => !row.deleted && row.allowanceId === allowanceId)
      .flatMap((row) => {
        const coverage = before.purchases.get(row.id);
        return coverage ? [coverage] : [];
      });
    const protectedCents = protectedPurchases
      .flatMap((row) => row.coverage)
      .filter((part) => part.windowId === sourceWindow.id)
      .reduce((sum, part) => sum + part.amountCents, 0);
    const movableCents = sourceWindow.amountCents - protectedCents;
    if (movableCents <= 0)
      throw new Error(
        `${allowance.name} has no unused funding left. Select a later funding window.`,
      );
    const superseded = new Set([
      ...resolves,
      ...snapshot.changes
        .filter((change) => !change.deleted)
        .flatMap((change) => change.proposal.resolves),
    ]);
    const parents = snapshot.changes.filter(
      (change) =>
        !change.deleted &&
        !superseded.has(change.id) &&
        change.proposal.entries.some((entry) => entry.allowanceId === allowanceId),
    );
    const referenced = new Set(
      parents.flatMap((change) => change.proposal.entries.map((entry) => entry.parentChangeId)),
    );
    const parent = parents.find((change) => !referenced.has(change.id));
    entries.push({
      allowanceId,
      windowId: sourceWindow.id,
      month: sourceWindow.month,
      sourcePeriodId: source.id,
      amountCents: sourceWindow.amountCents,
      protectedCents,
      movableCents,
      legacyPaycheck: allowance.monthPaycheck,
      parentChangeId: parent?.id ?? null,
      purchases: protectedPurchases,
    });
  }
  const proposal = {
    destinationPeriodId: destination.id,
    effectiveDate,
    scope: request.scope,
    placement,
    entries,
    resolves,
  };
  const command = AllowanceFundingChangeSchema.parse({
    id,
    proposal,
    updatedAt: new Date().toISOString(),
    updatedBy: '',
    deleted: false,
  });
  const afterPlan = { ...plan, fundingChanges: [...snapshot.changes, command] };
  const after = resolveAllowanceFunding(snapshot.limits, snapshot.purchases, afterPlan);
  if (after.issues.length) throw new Error(after.issues.map((row) => row.message).join(' '));
  for (const purchase of snapshot.purchases.filter(
    (row) => !row.deleted && request.allowanceIds.includes(row.allowanceId ?? ''),
  )) {
    if (
      JSON.stringify(before.purchases.get(purchase.id)?.coverage) !==
        JSON.stringify(after.purchases.get(purchase.id)?.coverage) ||
      before.purchases.get(purchase.id)?.directCents !==
        after.purchases.get(purchase.id)?.directCents
    )
      throw new Error(
        'This move would change a recorded purchase charge. Choose another paycheck.',
      );
  }
  const impacts: FundingMoveImpact[] = [];
  let carryoverChangeCents = 0;
  for (const period of [...snapshot.periods].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  )) {
    if (period.carryoverCents !== null || snapshot.oldRolloverPeriodIds.includes(period.id))
      carryoverChangeCents = 0;
    const beforeCents = totalLimitsForPeriod(snapshot.limits, period.id, plan);
    const afterCents = totalLimitsForPeriod(snapshot.limits, period.id, afterPlan);
    const beforeOver = totalOverspentForPeriod(
      snapshot.limits,
      snapshot.purchases,
      period.id,
      plan,
    );
    const afterOver = totalOverspentForPeriod(
      snapshot.limits,
      snapshot.purchases,
      period.id,
      afterPlan,
    );
    const releaseDelta =
      (after.periods.get(period.id)?.releasedCents ?? 0) -
      (before.periods.get(period.id)?.releasedCents ?? 0);
    const remainingChangeCents =
      carryoverChangeCents + beforeCents - afterCents + beforeOver - afterOver + releaseDelta;
    if (
      period.startDate < effectiveDate &&
      (beforeCents !== afterCents || beforeOver !== afterOver || releaseDelta !== 0)
    )
      throw new Error('This move would alter an earlier paycheck. It cannot be applied.');
    if (period.startDate >= effectiveDate)
      impacts.push({
        periodId: period.id,
        date: period.startDate,
        allowancesBeforeCents: beforeCents,
        allowancesAfterCents: afterCents,
        carryoverChangeCents,
        remainingChangeCents,
      });
    if (period.leftoverChoice !== null) carryoverChangeCents = 0;
    else carryoverChangeCents = remainingChangeCents;
  }
  const nextDates = Object.fromEntries(
    request.allowanceIds.map((allowanceId) => [
      allowanceId,
      after.windows
        .filter(
          (window) =>
            window.allowanceId === allowanceId && window.startDate >= destination.startDate,
        )
        .slice(0, 3)
        .map((window) => window.startDate),
    ]),
  );
  return {
    id,
    request,
    proposal: command.proposal,
    revision: JSON.stringify(snapshot),
    impacts,
    nextDates,
  };
}
export async function previewAllowanceFundingMove(
  request: FundingMoveRequest,
  { database = getDatabase(), today = todayPlainDate() }: Options = {},
): Promise<FundingMovePreview> {
  return database.transaction(
    'r',
    TABLES.map((name) => database.entityTable(name)),
    async () => buildPreview(await readSnapshot(database), request, today, createId()),
  );
}
export async function applyAllowanceFundingMove(
  preview: FundingMovePreview,
  { database = getDatabase(), today = todayPlainDate(), resolvingConflictIds = [] }: Options = {},
): Promise<void> {
  await database.transaction(
    'rw',
    [
      ...TABLES.map((name) => database.entityTable(name)),
      database.outbox,
      database.conflicts,
      database.syncMeta,
    ],
    async () => {
      const saved = await database.allowanceFundingChanges.get(preview.id);
      if (saved) {
        if (JSON.stringify(saved.proposal) !== JSON.stringify(preview.proposal))
          throw new Error('This move ID already has a different proposal.');
        return;
      }
      if (
        (await database.conflicts.toArray()).some((row) => !resolvingConflictIds.includes(row.id))
      )
        throw new Error('Resolve shared saving conflicts before moving funding.');
      const attention = (await database.syncMeta.get('sheetNeedsAttention'))?.value;
      if (Array.isArray(attention) && attention.length)
        throw new Error('Review Sheet needs attention before moving funding.');
      const snapshot = await readSnapshot(database);
      if (JSON.stringify(snapshot) !== preview.revision)
        throw new Error(
          'Your budget changed since this preview. Review it again before moving funding.',
        );
      const current = buildPreview(snapshot, preview.request, today, preview.id);
      if (JSON.stringify(current.proposal) !== JSON.stringify(preview.proposal))
        throw new Error('The funding preview changed. Review it again.');
      await saveEntity(
        'allowanceFundingChanges',
        { id: preview.id, proposal: preview.proposal, deleted: false },
        { database },
      );
      await database.conflicts.bulkDelete([...resolvingConflictIds]);
    },
  );
  if (database === getDatabase()) await useAllowanceFundingChangesStore.getState().load();
}
export async function listMovableAllowanceFunding({
  database = getDatabase(),
  today = todayPlainDate(),
}: Options = {}) {
  return database.transaction(
    'r',
    TABLES.map((name) => database.entityTable(name)),
    async () => {
      const snapshot = await readSnapshot(database);
      const plan = makePlan(snapshot);
      const result = resolveAllowanceFunding(snapshot.limits, snapshot.purchases, plan);
      return snapshot.allowances
        .filter(
          (row) =>
            !row.deleted &&
            !row.archived &&
            row.kind === 'regular' &&
            row.frequency === 'month' &&
            row.monthPaycheck !== 'split',
        )
        .map((allowance) => ({
          allowance,
          windows: result.windows.filter(
            (window: FundingWindow) =>
              window.allowanceId === allowance.id &&
              snapshot.periods.some(
                (period) =>
                  period.id === window.periodId &&
                  period.status === 'open' &&
                  period.endDate >= today,
              ),
          ),
          issues: result.issues.filter((issue) => issue.allowanceId === allowance.id),
        }));
    },
  );
}

/** Store status is checked by views; actions always re-read validated database records. */
export function hasFundingLoadError(): boolean {
  return TABLES.some((name) => ENTITY_STORES[name].getState().status === 'error');
}

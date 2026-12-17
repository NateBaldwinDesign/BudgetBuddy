import { createId } from '../../functions/createId';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import { MiniBudgetFundingSchema, type MiniBudgetFunding } from '../schemas';
import { getDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePurchasesStore,
} from './entityStores';
import {
  excludedMiniBudgetPurchaseIds,
  MINI_BUDGET_FINANCE_TABLES,
  publishFinanceChange,
  readFinanceRows,
  readMiniBudgetAccounting,
  withMiniBudgetAccounting,
} from './miniBudgetReserveActions';
import { saveSavingsPlan } from './savingsActions';
import { goalPaymentId } from '../../functions/planGoalSavings';

export interface NewMiniBudget {
  name: string;
  startDate: PlainDate | null;
  endDate: PlainDate | null;
}

/** Adds a mini budget (an allowance of kind "miniBudget"). Returns its id. */
export async function createMiniBudget(details: NewMiniBudget): Promise<string> {
  const id = createId();
  await useAllowancesStore.getState().save({ ...details, id, kind: 'miniBudget', flexible: false });
  return id;
}

/**
 * Copies a mini budget's groups and lines (with planned amounts) into a new one.
 * Money in and purchases stay with the original. Returns the new id.
 */
export async function duplicateMiniBudget(id: string, details: NewMiniBudget): Promise<string> {
  const original = useAllowancesStore.getState().byId[id];
  if (!original) return createMiniBudget(details);
  const copyId = createId();
  await useAllowancesStore.getState().save({
    ...original,
    ...details,
    id: copyId,
    archived: false,
    otherMoneyCents: 0,
    splitMode: 'dollars',
  });
  const groupStore = useMiniBudgetGroupsStore.getState();
  const lineStore = useMiniBudgetLinesStore.getState();
  const lines = lineStore.list().filter((line) => !line.deleted && line.allowanceId === id);
  for (const group of groupStore.list()) {
    if (group.deleted || group.allowanceId !== id) continue;
    const groupId = createId();
    await groupStore.save({ ...group, id: groupId, allowanceId: copyId });
    for (const line of lines.filter((row) => row.groupId === group.id)) {
      await lineStore.save({ ...line, id: createId(), allowanceId: copyId, groupId });
    }
  }
  return copyId;
}

const nextSortOrder = (
  rows: readonly { allowanceId: string; sortOrder: number; deleted: boolean }[],
  allowanceId: string,
) =>
  rows
    .filter((row) => !row.deleted && row.allowanceId === allowanceId)
    .reduce((highest, row) => Math.max(highest, row.sortOrder + 1), 0);

export async function addMiniBudgetGroup(allowanceId: string, name: string): Promise<string> {
  const store = useMiniBudgetGroupsStore.getState();
  const id = createId();
  await store.save({ id, allowanceId, name, sortOrder: nextSortOrder(store.list(), allowanceId) });
  return id;
}

export async function renameMiniBudgetGroup(id: string, name: string): Promise<void> {
  const group = useMiniBudgetGroupsStore.getState().byId[id];
  if (!group || group.deleted) return;
  await useMiniBudgetGroupsStore.getState().save({ ...group, name });
}

export async function addMiniBudgetLine(
  allowanceId: string,
  groupId: string,
  name: string,
  plannedCents = 0,
): Promise<string> {
  const store = useMiniBudgetLinesStore.getState();
  const id = createId();
  const sortOrder = nextSortOrder(
    store.list().filter((line) => line.groupId === groupId),
    allowanceId,
  );
  await store.save({ id, allowanceId, groupId, name, plannedCents, sortOrder });
  return id;
}

export async function saveMiniBudgetLine(
  id: string,
  changes: { name?: string; plannedCents?: number },
): Promise<void> {
  const line = useMiniBudgetLinesStore.getState().byId[id];
  if (!line || line.deleted) return;
  await useMiniBudgetLinesStore.getState().save({ ...line, ...changes });
}

/**
 * Sets many lines' planned amounts at once (rescale, make even, use the full total). Returns the
 * amounts they had before, so the change can be undone by passing them back in.
 */
export async function setPlannedAmounts(
  plannedByLineId: ReadonlyMap<string, number>,
): Promise<Map<string, number>> {
  const store = useMiniBudgetLinesStore.getState();
  const previous = new Map<string, number>();
  for (const [id, plannedCents] of plannedByLineId) {
    const line = store.byId[id];
    if (!line || line.deleted) continue;
    previous.set(id, line.plannedCents);
    if (line.plannedCents !== plannedCents) await store.save({ ...line, plannedCents });
  }
  return previous;
}

async function moveLinePurchasesToNotPlanned(lineIds: ReadonlySet<string>): Promise<void> {
  const purchases = usePurchasesStore.getState();
  for (const purchase of purchases.list()) {
    if (!purchase.deleted && purchase.miniBudgetLineId && lineIds.has(purchase.miniBudgetLineId)) {
      await purchases.save({ ...purchase, miniBudgetLineId: null });
    }
  }
}

/** Removes a line; its purchases move to "Not planned yet". */
export async function removeMiniBudgetLine(id: string): Promise<void> {
  await moveLinePurchasesToNotPlanned(new Set([id]));
  await useMiniBudgetLinesStore.getState().remove(id);
}

/** Removes a group and its lines; their purchases move to "Not planned yet". */
export async function removeMiniBudgetGroup(id: string): Promise<void> {
  const lines = useMiniBudgetLinesStore.getState();
  const lineIds = new Set(
    lines
      .list()
      .filter((line) => !line.deleted && line.groupId === id)
      .map((line) => line.id),
  );
  await moveLinePurchasesToNotPlanned(lineIds);
  for (const lineId of lineIds) await lines.remove(lineId);
  await useMiniBudgetGroupsStore.getState().remove(id);
}

/** Predictable ids so the same paycheck or goal funds a mini budget once (no duplicates). */
export const paycheckFundingId = (allowanceId: string, periodId: string) =>
  `fund_${allowanceId}_${periodId}`;
export const savingsFundingId = (allowanceId: string, goalId: string) =>
  `fund_${allowanceId}_${goalId}`;

/** Sets how much one paycheck puts into a mini budget. Returns the funding row's id. */
export async function setPaycheckFunding(
  allowanceId: string,
  periodId: string,
  amountCents: number,
  transferStatus?: MiniBudgetFunding['transferStatus'],
): Promise<string> {
  const link = (await readFinanceRows('miniBudgetSavingsLinks')).find(
    (row) => !row.deleted && !row.unlinkedDate && row.allowanceId === allowanceId,
  );
  if (link)
    return withMiniBudgetAccounting(async () => {
      const period = (await readFinanceRows('payPeriods')).find(
        (row) => row.id === periodId && !row.deleted,
      );
      if (!period) throw new Error('Pick an existing paycheck.');
      const id = goalPaymentId(link.goalId, periodId);
      const previous = (await readFinanceRows('savingsPlans')).find((row) => row.id === id);
      if (
        previous &&
        previous.isTransferred &&
        previous.amountCents !== amountCents &&
        transferStatus === undefined
      )
        throw new Error('Choose a transfer status for the changed amount.');
      const source = (await readFinanceRows('miniBudgetFunding')).find(
        (row) =>
          row.savingsLinkId === link.id &&
          row.sourceKind === 'linkedPlan' &&
          row.sourceRecordId === id,
      );
      if (source) await assertSourceAmount(source.id, amountCents);
      const problem = await saveSavingsPlan({
        id,
        goalId: link.goalId,
        periodId,
        amountCents,
        date: previous?.date ?? period.startDate,
        note: previous?.note ?? '',
        isTransferred:
          transferStatus === 'transferred' ||
          (transferStatus === undefined && !!previous?.isTransferred),
      });
      if (problem) throw new Error(problem);
      return source?.id ?? `mini_plan_${link.id}_${id}`;
    });
  if ((await readFinanceRows('payPeriods')).length) {
    return withMiniBudgetAccounting(() =>
      writePaycheckFunding(allowanceId, periodId, amountCents, transferStatus),
    );
  }
  return writePaycheckFunding(allowanceId, periodId, amountCents, transferStatus);
}

async function writePaycheckFunding(
  allowanceId: string,
  periodId: string,
  amountCents: number,
  transferStatus?: MiniBudgetFunding['transferStatus'],
): Promise<string> {
  const id = paycheckFundingId(allowanceId, periodId);
  const database = getDatabase();
  const hasPeriods = (await readFinanceRows('payPeriods')).length > 0;
  const saved = await database.transaction(
    'rw',
    hasPeriods
      ? [...MINI_BUDGET_FINANCE_TABLES.map((name) => database.entityTable(name)), database.outbox]
      : [database.miniBudgetFunding, database.outbox],
    async () => {
      const rawExisting =
        (await database.miniBudgetFunding.get(id)) ?? useMiniBudgetFundingStore.getState().byId[id];
      const parsed = rawExisting ? MiniBudgetFundingSchema.safeParse(rawExisting) : undefined;
      if (parsed && !parsed.success)
        throw new Error('This set-aside could not be read. Check its details before editing.');
      const existing = parsed?.data;
      const previous = existing && !existing.deleted ? existing : undefined;
      if (previous && hasPeriods) await assertSourceAmount(id, amountCents);
      if (
        previous &&
        previous.amountCents !== amountCents &&
        (previous.transferStatus === 'transferred' || previous.transferStatus === 'notNeeded') &&
        transferStatus === undefined
      )
        throw new Error('Choose a transfer status for the changed amount.');
      const nextStatus =
        transferStatus ?? (previous ? (previous.transferStatus ?? 'untracked') : 'planned');
      const transferredCents =
        nextStatus === 'transferred'
          ? amountCents
          : previous?.transferStatus === 'transferred'
            ? previous.amountCents
            : (previous?.transferredCents ?? 0);
      if (nextStatus === 'planned' && amountCents < transferredCents)
        throw new Error(
          'Keep at least the amount already moved, or choose Transferred to correct the recorded total.',
        );
      return saveEntity('miniBudgetFunding', {
        id,
        allowanceId,
        source: 'paycheck',
        periodId,
        goalId: null,
        amountCents,
        transferStatus: nextStatus,
        transferredCents,
        sourceKind: 'paycheckReservation',
        migrationState: 'ready',
        deleted: false,
      });
    },
  );
  publishFinanceChange(() =>
    useMiniBudgetFundingStore.setState((state) => ({ byId: { ...state.byId, [id]: saved } })),
  );
  return id;
}

/**
 * Sets how much a mini budget pulls from a savings goal. The pull is also a withdrawal in the
 * goal's activity (same id); the goal's balance moves by the difference. Returns null when the
 * goal doesn't exist.
 */
export async function setSavingsFunding(
  allowanceId: string,
  goalId: string,
  amountCents: number,
  today: PlainDate,
): Promise<string | null> {
  return withMiniBudgetAccounting(async () => {
    const goal = (await readFinanceRows('savingsGoals')).find((row) => row.id === goalId);
    if (!goal || goal.deleted) return null;
    if (today > todayPlainDate())
      throw new Error('Record money from savings after it moves, not on a future date.');
    if (!Number.isSafeInteger(amountCents) || amountCents < 0)
      throw new Error('Enter an amount of zero or more.');
    const rows = (await readFinanceRows('miniBudgetFunding')).filter(
      (row) =>
        !row.deleted &&
        row.allowanceId === allowanceId &&
        row.goalId === goalId &&
        row.source === 'savings' &&
        !row.savingsLinkId,
    );
    const previousCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
    const delta = amountCents - previousCents;
    if (!delta) return rows.at(-1)?.id ?? savingsFundingId(allowanceId, goalId);
    const name =
      (await readFinanceRows('allowances')).find((row) => row.id === allowanceId)?.name ??
      'a mini budget';
    if (delta > 0) {
      if (delta > goal.balanceCents)
        throw new Error('There is not enough money in this savings goal.');
      if (
        (await readFinanceRows('miniBudgetSavingsLinks')).some(
          (row) => !row.deleted && !row.unlinkedDate && row.goalId === goalId,
        )
      )
        throw new Error(
          'Use the linked goal reserve instead of withdrawing the same savings twice.',
        );
      const id = rows.length ? createId() : savingsFundingId(allowanceId, goalId);
      await saveEntity('miniBudgetFunding', {
        id,
        allowanceId,
        source: 'savings',
        sourceKind: 'manualSavings',
        periodId: null,
        goalId,
        amountCents: delta,
        availableDate: today,
        sourceRecordId: id,
        savingsLinkId: null,
        excludedPurchaseIds: await excludedMiniBudgetPurchaseIds(allowanceId),
        migrationState: 'ready',
      });
      await saveEntity('savingsActivity', {
        id,
        goalId,
        amountCents: -delta,
        date: today,
        note: `For ${name}`,
        periodId: null,
      });
      await saveEntity('savingsGoals', { ...goal, balanceCents: goal.balanceCents - delta });
      return id;
    }
    let reduction = -delta;
    for (const row of [...rows].reverse()) {
      const removed = Math.min(reduction, row.amountCents);
      await assertSourceAmount(row.id, row.amountCents - removed);
      const nextAmount = row.amountCents - removed;
      await saveEntity('miniBudgetFunding', {
        ...row,
        amountCents: nextAmount || row.amountCents,
        deleted: nextAmount === 0,
      });
      const activity = (await readFinanceRows('savingsActivity')).find(
        (item) => item.id === row.id,
      );
      if (!activity || activity.deleted)
        throw new Error('Review this savings withdrawal before correcting it.');
      await saveEntity('savingsActivity', {
        ...activity,
        amountCents: -nextAmount,
        deleted: nextAmount === 0,
      });
      reduction -= removed;
      if (!reduction) break;
    }
    await saveEntity('savingsGoals', { ...goal, balanceCents: goal.balanceCents - delta });
    return rows.at(-1)?.id ?? null;
  });
}

/** Removes money in. Money pulled from savings goes back into the goal. */
export async function removeMiniBudgetFunding(id: string): Promise<void> {
  await withMiniBudgetAccounting(async () => {
    const row = (await readFinanceRows('miniBudgetFunding')).find((item) => item.id === id);
    if (!row || row.deleted) return;
    await assertSourceAmount(id, 0);
    if (row.savingsLinkId)
      throw new Error('Change the shared savings plan or unlink the goal instead.');
    await saveEntity('miniBudgetFunding', { ...row, deleted: true });
    if (row.source !== 'savings') return;
    const activity = (await readFinanceRows('savingsActivity')).find((item) => item.id === id);
    if (!activity || activity.deleted)
      throw new Error('Review this savings withdrawal before removing it.');
    const goal = (await readFinanceRows('savingsGoals')).find((item) => item.id === row.goalId);
    if (!goal || goal.deleted)
      throw new Error('Restore the original savings goal before returning its money.');
    await saveEntity('savingsActivity', { ...activity, deleted: true });
    await saveEntity('savingsGoals', {
      ...goal,
      balanceCents: goal.balanceCents - activity.amountCents,
    });
  });
}

async function assertSourceAmount(id: string, amountCents: number): Promise<void> {
  const accounting = await readMiniBudgetAccounting();
  const reserve = accounting.reserves.get(id);
  if (reserve && amountCents < reserve.consumedCents + reserve.releasedCents)
    throw new Error(
      'Keep at least the money already spent or released. Review a historical correction first.',
    );
}

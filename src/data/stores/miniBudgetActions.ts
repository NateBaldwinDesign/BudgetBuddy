import { createId } from '../../functions/createId';
import type { PlainDate } from '../../functions/plainDate';
import { MiniBudgetFundingSchema, type MiniBudgetFunding } from '../schemas';
import { getDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePurchasesStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
} from './entityStores';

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
  const id = paycheckFundingId(allowanceId, periodId);
  const database = getDatabase();
  const saved = await database.transaction(
    'rw',
    [database.miniBudgetFunding, database.outbox],
    async () => {
      const rawExisting =
        (await database.miniBudgetFunding.get(id)) ?? useMiniBudgetFundingStore.getState().byId[id];
      const parsed = rawExisting ? MiniBudgetFundingSchema.safeParse(rawExisting) : undefined;
      if (parsed && !parsed.success)
        throw new Error('This set-aside could not be read. Check its details before editing.');
      const existing = parsed?.data;
      const previous = existing && !existing.deleted ? existing : undefined;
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
        deleted: false,
      });
    },
  );
  useMiniBudgetFundingStore.setState((state) => ({ byId: { ...state.byId, [id]: saved } }));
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
  const goal = useSavingsGoalsStore.getState().byId[goalId];
  if (!goal || goal.deleted) return null;
  const id = savingsFundingId(allowanceId, goalId);
  const existing = useSavingsActivityStore.getState().byId[id];
  const previousCents = existing && !existing.deleted ? -existing.amountCents : 0;
  const name = useAllowancesStore.getState().byId[allowanceId]?.name ?? 'a mini budget';
  await useMiniBudgetFundingStore.getState().save({
    id,
    allowanceId,
    source: 'savings',
    periodId: null,
    goalId,
    amountCents,
    deleted: false,
  });
  await useSavingsActivityStore.getState().save({
    id,
    goalId,
    amountCents: -amountCents,
    date: today,
    note: `For ${name}`,
    periodId: null,
    deleted: false,
  });
  await useSavingsGoalsStore
    .getState()
    .save({ ...goal, balanceCents: goal.balanceCents - amountCents + previousCents });
  return id;
}

/** Removes money in. Money pulled from savings goes back into the goal. */
export async function removeMiniBudgetFunding(id: string): Promise<void> {
  const row = useMiniBudgetFundingStore.getState().byId[id];
  if (!row || row.deleted) return;
  await useMiniBudgetFundingStore.getState().remove(id);
  if (row.source !== 'savings') return;
  const activity = useSavingsActivityStore.getState().byId[id];
  if (!activity || activity.deleted) return;
  await useSavingsActivityStore.getState().remove(id);
  const goal = row.goalId ? useSavingsGoalsStore.getState().byId[row.goalId] : undefined;
  if (!goal || goal.deleted) return;
  await useSavingsGoalsStore
    .getState()
    .save({ ...goal, balanceCents: goal.balanceCents - activity.amountCents });
}

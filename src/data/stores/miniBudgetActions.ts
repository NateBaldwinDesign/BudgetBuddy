import { createId } from '../../functions/createId';
import type { PlainDate } from '../../functions/plainDate';
import {
  useAllowancesStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePurchasesStore,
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

import { ENTITY_NAMES, ENTITY_SCHEMAS, type EntityName } from '../schemas';
import type { BudgetDatabase, ConflictRecord, OutboxEntry } from '../storage/database';
import type { RowWrite, SheetsClient } from './SheetsClient';
import { SHEET_TABS, cellsToRow, rowToCells, type SheetContext } from './sheetTabs';

export interface SheetProblem {
  tab: string;
  rowNumber: number;
  message: string;
}

export const NEEDS_ATTENTION_KEY = 'sheetNeedsAttention';
export const LAST_SYNCED_KEY = 'lastSyncedAt';

const IGNORED_FIELDS = new Set(['updatedAt', 'updatedBy']);
const isSame = (first: unknown, second: unknown) =>
  JSON.stringify(first) === JSON.stringify(second);

interface MergeResult {
  merged: Record<string, unknown>;
  conflictFields: string[];
  usedOurs: boolean;
}

/** Field-by-field three-way merge. If only we changed a field, ours wins; if both did, theirs stays and we ask. */
export function mergeRow(
  before: Record<string, unknown>,
  ours: Record<string, unknown>,
  theirs: Record<string, unknown>,
): MergeResult {
  const merged: Record<string, unknown> = { ...theirs };
  const conflictFields: string[] = [];
  let usedOurs = false;
  const fields = new Set([...Object.keys(ours), ...Object.keys(theirs)]);
  for (const field of fields) {
    if (IGNORED_FIELDS.has(field)) continue;
    const weChanged = !isSame(before[field], ours[field]);
    const theyChanged = !isSame(before[field], theirs[field]);
    if (!weChanged || isSame(ours[field], theirs[field])) continue;
    if (theyChanged) {
      conflictFields.push(field);
    } else {
      merged[field] = ours[field];
      usedOurs = true;
    }
  }
  if (usedOurs) {
    merged.updatedAt = ours.updatedAt;
    merged.updatedBy = ours.updatedBy;
  }
  return { merged, conflictFields, usedOurs };
}

interface LoadedTab {
  headers: string[];
  rows: unknown[][];
}

export interface SyncEngineOptions {
  database: BudgetDatabase;
  client: SheetsClient;
  spreadsheetId: string;
  now?: () => Date;
}

export interface PushResult {
  sent: number;
  conflicts: number;
}

export interface PullResult {
  needsAttention: SheetProblem[];
}

/** Moves changes between this device and the Google Sheet. */
export function createSyncEngine({
  database,
  client,
  spreadsheetId,
  now = () => new Date(),
}: SyncEngineOptions) {
  async function loadTabs(entities: EntityName[]): Promise<Map<EntityName, LoadedTab | undefined>> {
    const titles = entities.map((entity) => SHEET_TABS[entity].title);
    const data = await client.readTabs(spreadsheetId, titles);
    return new Map(
      entities.map((entity) => {
        const [headerRow, ...rows] = data[SHEET_TABS[entity].title] ?? [];
        return [entity, headerRow ? { headers: headerRow.map(String), rows } : undefined];
      }),
    );
  }

  /** Sheets made by an older version may lack newer columns; add them at the end of the header row. */
  async function addMissingColumns(tabs: Map<EntityName, LoadedTab | undefined>): Promise<void> {
    const writes: RowWrite[] = [];
    for (const [entity, tab] of tabs) {
      if (!tab) continue;
      const missing = SHEET_TABS[entity].columns
        .map((column) => column.header)
        .filter((header) => !tab.headers.includes(header));
      if (missing.length === 0) continue;
      tab.headers = [...tab.headers, ...missing];
      writes.push({ tab: SHEET_TABS[entity].title, rowNumber: 1, cells: tab.headers });
    }
    if (writes.length > 0) await client.writeRows(spreadsheetId, writes);
  }

  async function buildContext(): Promise<SheetContext> {
    const categories = await database.categories.toArray();
    return {
      categoryNameById: Object.fromEntries(
        categories.map((category) => [category.id, category.name]),
      ),
    };
  }

  async function push(): Promise<PushResult> {
    const entries = await database.outbox.orderBy('seq').toArray();
    if (entries.length === 0) return { sent: 0, conflicts: 0 };
    const tabs = await loadTabs([...new Set(entries.map((entry) => entry.entity))]);
    await addMissingColumns(tabs);
    const context = await buildContext();
    const writes: RowWrite[] = [];
    const appends = new Map<string, unknown[][]>();
    const merges: { entry: OutboxEntry; merged: Record<string, unknown> | null }[] = [];
    const conflicts: ConflictRecord[] = [];
    const detectedAt = now().toISOString();

    for (const entry of entries) {
      const tab = tabs.get(entry.entity);
      const definition = SHEET_TABS[entry.entity];
      if (!tab) throw new Error(`The "${definition.title}" tab is missing from the spreadsheet.`);
      const idIndex = tab.headers.indexOf('ID');
      const rowIndex = tab.rows.findIndex(
        (cells) => String(cells[idIndex] ?? '') === entry.entityId,
      );
      const ours = entry.after;

      if (rowIndex === -1) {
        if (ours.deleted === true) {
          merges.push({ entry, merged: null });
          continue;
        }
        const cells = rowToCells(entry.entity, ours as never, tab.headers, context);
        tab.rows.push(cells);
        appends.set(definition.title, [...(appends.get(definition.title) ?? []), cells]);
        merges.push({ entry, merged: ours });
        continue;
      }

      const existingCells = tab.rows[rowIndex] ?? [];
      const remote = cellsToRow(entry.entity, tab.headers, existingCells);
      let merged = ours;
      if (remote.ok) {
        const theirs = remote.row as Record<string, unknown>;
        const result = mergeRow(entry.before ?? theirs, ours, theirs);
        merged = ENTITY_SCHEMAS[entry.entity].parse(result.merged) as Record<string, unknown>;
        for (const field of result.conflictFields) {
          conflicts.push({
            id: `${entry.entity}_${entry.entityId}_${field}`,
            entity: entry.entity,
            entityId: entry.entityId,
            itemName: String(theirs.name ?? theirs.nickname ?? theirs.id ?? ''),
            field,
            ourValue: ours[field],
            theirValue: theirs[field],
            theirUpdatedBy: String(theirs.updatedBy ?? ''),
            detectedAt,
          });
        }
      }
      const cells = rowToCells(entry.entity, merged as never, tab.headers, context, existingCells);
      tab.rows[rowIndex] = cells;
      writes.push({ tab: definition.title, rowNumber: rowIndex + 2, cells });
      merges.push({ entry, merged });
    }

    if (writes.length > 0) await client.writeRows(spreadsheetId, writes);
    for (const [title, rows] of appends) await client.appendRows(spreadsheetId, title, rows);

    const tables = [...new Set(entries.map((entry) => database.entityTable(entry.entity)))];
    await database.transaction('rw', [...tables, database.outbox, database.conflicts], async () => {
      for (const { entry, merged } of merges) {
        const current = entry.seq === undefined ? undefined : await database.outbox.get(entry.seq);
        const changedSincePush = current !== undefined && current.createdAt !== entry.createdAt;
        if (changedSincePush && current.seq !== undefined) {
          await database.outbox.update(current.seq, { before: merged });
        } else if (entry.seq !== undefined) {
          await database.outbox.delete(entry.seq);
          if (merged) await database.entityTable(entry.entity).put(merged as never);
        }
      }
      await database.conflicts.bulkPut(conflicts);
    });
    return { sent: entries.length, conflicts: conflicts.length };
  }

  async function pull(): Promise<PullResult> {
    const tabs = await loadTabs([...ENTITY_NAMES]);
    const waiting = new Set(
      (await database.outbox.toArray()).map((entry) => `${entry.entity}:${entry.entityId}`),
    );
    const needsAttention: SheetProblem[] = [];

    for (const entity of ENTITY_NAMES) {
      const title = SHEET_TABS[entity].title;
      const tab = tabs.get(entity);
      if (!tab) {
        needsAttention.push({
          tab: title,
          rowNumber: 1,
          message: `The "${title}" tab is missing.`,
        });
        continue;
      }
      const idIndex = tab.headers.indexOf('ID');
      const keepIds = new Set<string>();
      const incoming: Record<string, unknown>[] = [];
      tab.rows.forEach((cells, index) => {
        const rowNumber = index + 2;
        if (cells.every((cell) => cell === '' || cell === null || cell === undefined)) return;
        const id = String(cells[idIndex] ?? '').trim();
        if (!id) {
          needsAttention.push({
            tab: title,
            rowNumber,
            message: 'ID: this row has no ID, so the app cannot use it.',
          });
          return;
        }
        keepIds.add(id);
        const result = cellsToRow(entity, tab.headers, cells);
        if (!result.ok) {
          needsAttention.push({ tab: title, rowNumber, message: result.message });
          return;
        }
        if (!waiting.has(`${entity}:${id}`)) incoming.push(result.row as Record<string, unknown>);
      });

      const table = database.table(entity);
      await database.transaction('rw', table, async () => {
        const localIds = (await table.toCollection().primaryKeys()) as string[];
        const removed = localIds.filter(
          (id) => !keepIds.has(id) && !waiting.has(`${entity}:${id}`),
        );
        await table.bulkDelete(removed);
        await table.bulkPut(incoming);
      });
    }

    await database.syncMeta.bulkPut([
      { key: NEEDS_ATTENTION_KEY, value: needsAttention },
      { key: LAST_SYNCED_KEY, value: now().toISOString() },
    ]);
    return { needsAttention };
  }

  async function sync(): Promise<PushResult & PullResult> {
    const pushed = await push();
    const pulled = await pull();
    return { ...pushed, ...pulled };
  }

  return { push, pull, sync };
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;

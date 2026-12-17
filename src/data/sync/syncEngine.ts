import {
  ENTITY_NAMES,
  ENTITY_SCHEMAS,
  SCHEMA_VERSION,
  migrateMiniBudgetLedger,
  type Snapshot,
  type EntityName,
} from '../schemas';
import type { BudgetDatabase, ConflictRecord, OutboxEntry } from '../storage/database';
import type { RowWrite, SheetsClient } from './SheetsClient';
import { createAllowancesFromCategories } from '../../functions/createAllowancesFromCategories';
import { saveEntity } from '../storage/saveEntity';
import { buildTabSetup } from './createBudgetSpreadsheet';
import { SHEET_TABS, cellsToRow, idHeaderOf, rowToCells, type SheetContext } from './sheetTabs';
import { refreshAllowanceFundingConflicts } from './allowanceFundingConflicts';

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
  /** Who is signed in; recorded on rows the engine creates itself (the one-time allowance split). */
  userEmail?: string;
  now?: () => Date;
}

export interface PushResult {
  sent: number;
  conflicts: number;
}

export interface PullResult {
  needsAttention: SheetProblem[];
  /** Allowances made by the one-time split from categories (0 almost always). */
  createdAllowances: number;
}

const TRUE_WORDS = new Set(['true', 'yes', 'y', 'x', '✓', '1']);
const readFlexibleCell = (cell: unknown) =>
  cell === true ||
  TRUE_WORDS.has(
    String(cell ?? '')
      .trim()
      .toLowerCase(),
  );

/** Moves changes between this device and the Google Sheet. */
export function createSyncEngine({
  database,
  client,
  spreadsheetId,
  userEmail = '',
  now = () => new Date(),
}: SyncEngineOptions) {
  async function readSchemaVersion(): Promise<number | null> {
    const data = await client.readTabs(spreadsheetId, ['Settings']);
    const [headers, ...rows] = data.Settings ?? [];
    const keyIndex = headers?.indexOf('Key') ?? -1;
    const valueIndex = headers?.indexOf('Value') ?? -1;
    const versionRow = rows.findLast((row) => row[keyIndex] === 'schemaVersion');
    if (!versionRow) return null;
    const version = Number(versionRow[valueIndex]);
    if (!Number.isSafeInteger(version) || version < 1)
      throw new Error('The spreadsheet data version cannot be read.');
    if (version > SCHEMA_VERSION)
      throw new Error(
        `This data was saved by a newer version of Budget Buddy (v${version}). Reload to update the app.`,
      );
    return version;
  }

  async function loadTabs(entities: EntityName[]): Promise<Map<EntityName, LoadedTab | undefined>> {
    const titles = entities.map((entity) => SHEET_TABS[entity].title);
    const data = await client.readTabs(spreadsheetId, titles);
    const tabs = new Map(
      entities.map((entity): [EntityName, LoadedTab | undefined] => {
        const [headerRow, ...rows] = data[SHEET_TABS[entity].title] ?? [];
        return [entity, headerRow ? { headers: headerRow.map(String), rows } : undefined];
      }),
    );
    // Tabs added after launch (like Allowances) are created on older sheets. Others are reported.
    const created = entities.filter(
      (entity) => !tabs.get(entity) && SHEET_TABS[entity].createIfMissing,
    );
    if (created.length > 0) {
      const setups = created.map((entity) => buildTabSetup(SHEET_TABS[entity]));
      await client.addTabs(spreadsheetId, setups);
      setups.forEach((setup, index) => {
        const entity = created[index];
        if (entity) tabs.set(entity, { headers: setup.headers, rows: [] });
      });
    }
    return tabs;
  }

  /** Sheets made by an older version may lack newer columns; add them at the end of the header row. */
  async function addMissingColumns(tabs: Map<EntityName, LoadedTab | undefined>): Promise<void> {
    const writes: RowWrite[] = [];
    for (const [entity, tab] of tabs) {
      if (!tab) continue;
      const missing = SHEET_TABS[entity].columns
        .filter((column) => !column.legacy)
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
    const allowances = await database.allowances.toArray();
    return {
      categoryNameById: Object.fromEntries(
        categories.map((category) => [category.id, category.name]),
      ),
      allowanceById: Object.fromEntries(
        allowances.map((allowance) => [
          allowance.id,
          { name: allowance.name, categoryId: allowance.categoryId },
        ]),
      ),
    };
  }

  async function push(): Promise<PushResult> {
    const schemaVersion = await readSchemaVersion();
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
      const idIndex = tab.headers.indexOf(idHeaderOf(entry.entity));
      // If a row was copied by mistake, update the last copy: it's the one reading keeps.
      const rowIndex = tab.rows.findLastIndex(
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
      if (!remote.ok) {
        const problem = { tab: definition.title, rowNumber: rowIndex + 2, message: remote.message };
        const previous = (await database.syncMeta.get(NEEDS_ATTENTION_KEY))?.value;
        await database.syncMeta.put({
          key: NEEDS_ATTENTION_KEY,
          value: [...(Array.isArray(previous) ? previous : []), problem],
        });
        throw new Error(
          `The "${definition.title}" row cannot be read. Check Sheet needs attention before saving.`,
        );
      }
      let merged = ours;
      if (remote.ok) {
        const theirs = remote.row as Record<string, unknown>;
        const before = { ...(entry.before ?? theirs) };
        if (schemaVersion !== null && schemaVersion < 16 && entry.entity === 'miniBudgetFunding') {
          // Newly appended blank cells are defaults, not a competing source edit.
          for (const field of [
            'sourceKind',
            'sourceRecordId',
            'savingsLinkId',
            'excludedPurchaseIds',
            'availableDate',
            'migrationState',
          ]) {
            const column = definition.columns.find((candidate) => candidate.field === field);
            const index = tab.headers.indexOf(column?.header ?? '');
            if (index < 0 || existingCells[index] === '' || existingCells[index] === undefined)
              before[field] = theirs[field];
          }
        }
        const result = mergeRow(before, ours, theirs);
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
    await refreshAllowanceFundingConflicts(database);
    return { sent: entries.length, conflicts: await database.conflicts.count() };
  }

  async function pull(): Promise<PullResult> {
    const schemaVersion = await readSchemaVersion();
    const tabs = await loadTabs([...ENTITY_NAMES]);
    const waiting = new Set(
      (await database.outbox.toArray()).map((entry) => `${entry.entity}:${entry.entityId}`),
    );
    const needsAttention: SheetProblem[] = [];
    const snapshot: Snapshot = {};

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
      const idIndex = tab.headers.indexOf(idHeaderOf(entity));
      const keepIds = new Set<string>();
      const incoming: Record<string, unknown>[] = [];
      tab.rows.forEach((cells, index) => {
        const rowNumber = index + 2;
        // Checkbox columns fill every empty row with FALSE, so an unticked box alone isn't data.
        if (
          cells.every(
            (cell) => cell === '' || cell === null || cell === undefined || cell === false,
          )
        )
          return;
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
        if (!waiting.has(`${entity}:${id}`)) {
          let row = result.row as Record<string, unknown>;
          if (schemaVersion !== null && schemaVersion < 16 && entity === 'miniBudgetFunding') {
            for (const field of [
              'sourceKind',
              'sourceRecordId',
              'savingsLinkId',
              'excludedPurchaseIds',
              'availableDate',
              'migrationState',
            ]) {
              const column = SHEET_TABS[entity].columns.find(
                (candidate) => candidate.field === field,
              );
              const columnIndex = tab.headers.indexOf(column?.header ?? '');
              if (columnIndex < 0 || cells[columnIndex] === '' || cells[columnIndex] === undefined)
                row = Object.fromEntries(Object.entries(row).filter(([key]) => key !== field));
            }
          }
          incoming.push(row);
        }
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
      snapshot[entity] = incoming;
    }

    if (
      schemaVersion !== null &&
      schemaVersion < 16 &&
      needsAttention.length === 0 &&
      (await database.conflicts.count()) === 0
    ) {
      // Include local pending edits; saveEntity keeps the original before side of their outbox.
      for (const entity of ENTITY_NAMES) snapshot[entity] = await database.table(entity).toArray();
      const migrated = migrateMiniBudgetLedger(snapshot);
      for (const entity of ['allowances', 'miniBudgetFunding', 'savingsActivity'] as const) {
        for (const row of migrated[entity] ?? [])
          await saveEntity(entity, row as never, { database, userEmail, now: now() });
      }
      await saveEntity(
        'settings',
        { id: 'schemaVersion', value: String(SCHEMA_VERSION) },
        { database, userEmail, now: now() },
      );
    }

    const createdAllowances = await splitAllowancesFromCategories(tabs);
    if (schemaVersion !== null && schemaVersion < SCHEMA_VERSION && needsAttention.length === 0)
      await saveEntity(
        'settings',
        { id: 'schemaVersion', value: String(SCHEMA_VERSION) },
        { database, userEmail, now: now() },
      );
    if (needsAttention.length === 0) await refreshAllowanceFundingConflicts(database);

    await database.syncMeta.bulkPut([
      { key: NEEDS_ATTENTION_KEY, value: needsAttention },
      { key: LAST_SYNCED_KEY, value: now().toISOString() },
    ]);
    return { needsAttention, createdAllowances };
  }

  /**
   * One-time upgrade for budgets made before allowances were their own list: categories that had
   * purchases, usual amounts, or "Flexible" become allowances (see createAllowancesFromCategories).
   */
  async function splitAllowancesFromCategories(
    tabs: Map<EntityName, LoadedTab | undefined>,
  ): Promise<number> {
    const sheetAllowances = tabs.get('allowances');
    if (!sheetAllowances || sheetAllowances.rows.some((cells) => cells.some((cell) => cell !== '')))
      return 0;
    if ((await database.allowances.count()) > 0) return 0;
    if ((await database.outbox.filter((entry) => entry.entity === 'allowances').count()) > 0)
      return 0;

    const categoriesTab = tabs.get('categories');
    const idIndex = categoriesTab?.headers.indexOf('ID') ?? -1;
    const flexibleIndex = categoriesTab?.headers.indexOf('Flexible') ?? -1;
    const flexibleIds = new Set(
      flexibleIndex < 0
        ? []
        : (categoriesTab?.rows ?? [])
            .filter((cells) => readFlexibleCell(cells[flexibleIndex]))
            .map((cells) => String(cells[idIndex] ?? '').trim()),
    );
    const categories = (await database.categories.toArray()).map((category) => ({
      ...category,
      flexible: flexibleIds.has(category.id),
    }));
    const created = createAllowancesFromCategories(
      categories,
      await database.purchases.toArray(),
      await database.spendingLimits.toArray(),
    );
    const options = { database, userEmail, now: now() };
    for (const allowance of created) await saveEntity('allowances', allowance, options);
    return created.length;
  }

  async function sync(): Promise<PushResult & PullResult> {
    const version = await readSchemaVersion();
    if (version !== null && version < 16) {
      const pulled = await pull();
      if (pulled.needsAttention.length > 0 || (await database.conflicts.count()) > 0)
        return { ...pulled, sent: 0, conflicts: await database.conflicts.count() };
      const pushed = await push();
      return { ...pushed, ...pulled };
    }
    const pushed = await push();
    const pulled = await pull();
    if (pulled.createdAllowances === 0) return { ...pushed, ...pulled };
    const pushedAgain = await push();
    return {
      sent: pushed.sent + pushedAgain.sent,
      conflicts: pushed.conflicts + pushedAgain.conflicts,
      ...pulled,
    };
  }

  return { push, pull, sync };
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;

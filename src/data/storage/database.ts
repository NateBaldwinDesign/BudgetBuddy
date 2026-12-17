import Dexie, { type EntityTable, type Table } from 'dexie';
import type { EntityName, EntityOf } from '../schemas';
import { migrateMiniBudgetLedger, type Snapshot } from '../schemas/migrations';

/** One queued change waiting to be sent to the Google Sheet. */
export interface OutboxEntry {
  seq?: number;
  entity: EntityName;
  entityId: string;
  /** The row as it was when we last synced (null = new). Used to detect conflicts. */
  before: Record<string, unknown> | null;
  after: Record<string, unknown>;
  createdAt: string;
}

/** A field both of us changed differently; waits in "Needs your choice". */
export interface ConflictRecord {
  id: string;
  entity: EntityName;
  entityId: string;
  /** Readable name of the item, e.g. "Netflix". */
  itemName: string;
  field: string;
  ourValue: unknown;
  theirValue: unknown;
  theirUpdatedBy: string;
  detectedAt: string;
}

export interface SyncMetaRecord {
  key: string;
  value: unknown;
}

type EntityTables = { [Name in EntityName]: Table<EntityOf<Name>, string> };

export const DEFAULT_DATABASE_NAME = 'budget-buddy';

/** IndexedDB on this device: every entity table plus the sync bookkeeping tables. */
export class BudgetDatabase extends Dexie {
  declare categories: EntityTables['categories'];
  declare allowances: EntityTables['allowances'];
  declare allowanceFundingChanges: EntityTables['allowanceFundingChanges'];
  declare bills: EntityTables['bills'];
  declare debts: EntityTables['debts'];
  declare incomeSources: EntityTables['incomeSources'];
  declare payPeriods: EntityTables['payPeriods'];
  declare billOccurrences: EntityTables['billOccurrences'];
  declare incomeEntries: EntityTables['incomeEntries'];
  declare purchases: EntityTables['purchases'];
  declare spendingLimits: EntityTables['spendingLimits'];
  declare savingsGoals: EntityTables['savingsGoals'];
  declare savingsActivity: EntityTables['savingsActivity'];
  declare savingsPlans: EntityTables['savingsPlans'];
  declare miniBudgetGroups: EntityTables['miniBudgetGroups'];
  declare miniBudgetLines: EntityTables['miniBudgetLines'];
  declare miniBudgetFunding: EntityTables['miniBudgetFunding'];
  declare miniBudgetSavingsLinks: EntityTables['miniBudgetSavingsLinks'];
  declare miniBudgetReleases: EntityTables['miniBudgetReleases'];
  declare moneyLocations: EntityTables['moneyLocations'];
  declare settings: EntityTables['settings'];
  declare outbox: EntityTable<OutboxEntry, 'seq'>;
  declare conflicts: EntityTable<ConflictRecord, 'id'>;
  declare syncMeta: EntityTable<SyncMetaRecord, 'key'>;

  constructor(name = DEFAULT_DATABASE_NAME) {
    super(name);
    this.version(1).stores({
      categories: 'id',
      bills: 'id',
      debts: 'id',
      incomeSources: 'id',
      payPeriods: 'id, startDate',
      billOccurrences: 'id, periodId, itemId, dueDate',
      incomeEntries: 'id, periodId, sourceId',
      purchases: 'id, periodId, categoryId',
      spendingLimits: 'id, categoryId, periodId',
      savingsGoals: 'id',
      savingsActivity: 'id, goalId',
      moneyLocations: 'id',
      settings: 'id',
      outbox: '++seq, [entity+entityId]',
      conflicts: 'id, [entity+entityId]',
      syncMeta: 'key',
    });
    this.version(2)
      .stores({
        allowances: 'id',
        purchases: 'id, periodId, allowanceId',
        spendingLimits: 'id, allowanceId, periodId',
      })
      .upgrade(async (transaction) => {
        // Purchases and limits now point at an allowance; allowance ids reuse the old category ids.
        const rename = (row: Record<string, unknown> | null) => {
          if (!row || !('categoryId' in row)) return row;
          const { categoryId, ...rest } = row;
          return { ...rest, allowanceId: categoryId };
        };
        for (const tableName of ['purchases', 'spendingLimits']) {
          await transaction
            .table(tableName)
            .toCollection()
            .modify((row: Record<string, unknown>, ref: { value: unknown }) => {
              ref.value = rename(row);
            });
        }
        await transaction
          .table('outbox')
          .toCollection()
          .modify((entry: OutboxEntry) => {
            if (entry.entity !== 'purchases' && entry.entity !== 'spendingLimits') return;
            entry.before = rename(entry.before);
            entry.after = rename(entry.after) ?? entry.after;
          });
      });
    this.version(3).stores({
      miniBudgetGroups: 'id, allowanceId',
      miniBudgetLines: 'id, allowanceId, groupId',
      miniBudgetFunding: 'id, allowanceId, periodId',
    });
    this.version(4)
      .stores({ savingsPlans: 'id, goalId, periodId' })
      .upgrade(async (transaction) => {
        const withTransferStatus = (row: Record<string, unknown> | null) =>
          row ? { transferStatus: 'untracked', transferredCents: 0, ...row } : null;
        await transaction
          .table('miniBudgetFunding')
          .toCollection()
          .modify((row: Record<string, unknown>, reference: { value: unknown }) => {
            reference.value = withTransferStatus(row);
          });
        await transaction
          .table('outbox')
          .toCollection()
          .modify((entry: OutboxEntry) => {
            if (entry.entity !== 'miniBudgetFunding') return;
            entry.before = withTransferStatus(entry.before);
            entry.after = withTransferStatus(entry.after) ?? entry.after;
          });
      });
    this.version(5)
      .stores({
        miniBudgetSavingsLinks: 'id, allowanceId, goalId',
        miniBudgetReleases: 'id, allowanceId, periodId, goalId',
      })
      .upgrade(async (transaction) => {
        const names = [
          'allowances',
          'miniBudgetLines',
          'miniBudgetFunding',
          'savingsActivity',
        ] as const;
        const snapshot: Snapshot = {};
        for (const entity of names) snapshot[entity] = await transaction.table(entity).toArray();
        const migrated = migrateMiniBudgetLedger(snapshot);
        for (const entity of ['allowances', 'miniBudgetFunding', 'savingsActivity'] as const) {
          await transaction.table(entity).bulkPut(migrated[entity] ?? []);
        }
        await transaction
          .table('outbox')
          .toCollection()
          .modify((entry: OutboxEntry) => {
            if (!['allowances', 'miniBudgetFunding', 'savingsActivity'].includes(entry.entity))
              return;
            const migrate = (row: Record<string, unknown> | null) =>
              row === null
                ? null
                : (migrateMiniBudgetLedger({ ...snapshot, [entry.entity]: [row] })[
                    entry.entity
                  ]?.[0] ?? row);
            entry.before = migrate(entry.before);
            entry.after = migrate(entry.after) ?? entry.after;
          });
      });
    this.version(6)
      .stores({ allowanceFundingChanges: 'id' })
      .upgrade(async (transaction) => {
        await transaction
          .table('purchases')
          .toCollection()
          .modify((row: Record<string, unknown>) => {
            if (!('allowanceCoverage' in row)) row.allowanceCoverage = null;
          });
      });
  }

  entityTable<Name extends EntityName>(entity: Name): EntityTables[Name] {
    return this.table(entity) as unknown as EntityTables[Name];
  }
}

let sharedDatabase: BudgetDatabase | undefined;

/** The app's database (created on first use). */
export function getDatabase(): BudgetDatabase {
  sharedDatabase ??= new BudgetDatabase();
  return sharedDatabase;
}

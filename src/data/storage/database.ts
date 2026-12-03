import Dexie, { type EntityTable, type Table } from 'dexie';
import type { EntityName, EntityOf } from '../schemas';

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

import { createAllowancesFromCategories } from '../../functions/createAllowancesFromCategories';
import { SCHEMA_VERSION } from './version';
import { PlainDateSchema } from './common';
import { MiniBudgetLineSchema } from './entities';

type Row = Record<string, unknown>;
/** All stored rows grouped by entity name, as read before validation. */
export type Snapshot = Record<string, Row[] | undefined>;
/** migrations[n] converts version n−1 data into version n. */
export type Migrations = Record<number, (data: Snapshot) => Snapshot>;

/** Adds ledger metadata without converting the legacy other-money scalar into duplicate funding. */
export function migrateMiniBudgetLedger(data: Snapshot): Snapshot {
  const activity = data.savingsActivity ?? [];
  return {
    ...data,
    allowances: data.allowances?.map((row) => {
      const plannedCents = (data.miniBudgetLines ?? [])
        .filter(
          (line) =>
            line.allowanceId === row.id &&
            line.deleted !== true &&
            MiniBudgetLineSchema.safeParse(line).success,
        )
        .reduce((total, line) => total + Number(line.plannedCents), 0);
      return {
        spendingTargetCents:
          row.kind === 'miniBudget' && plannedCents > 0 && Number.isSafeInteger(plannedCents)
            ? plannedCents
            : null,
        otherMoneyAvailableDate: null,
        otherMoneyExcludedPurchaseIds: [],
        ...row,
      };
    }),
    miniBudgetFunding: data.miniBudgetFunding?.map((row) => {
      const matching = activity.find(
        (entry) =>
          entry.id === row.id &&
          entry.goalId === row.goalId &&
          entry.deleted !== true &&
          typeof row.amountCents === 'number' &&
          row.amountCents > 0 &&
          entry.amountCents === -row.amountCents &&
          PlainDateSchema.safeParse(entry.date).success,
      );
      return {
        sourceKind: null,
        sourceRecordId: null,
        savingsLinkId: null,
        excludedPurchaseIds: [],
        availableDate: row.source === 'savings' ? (matching?.date ?? null) : null,
        migrationState: row.source === 'savings' && !matching ? 'needsAvailability' : 'ready',
        ...row,
      };
    }),
    savingsActivity: activity.map((row) => ({
      miniBudgetAllowanceId: null,
      miniBudgetPurchaseId: null,
      miniBudgetReleaseId: null,
      savingsLinkId: null,
      ...row,
    })),
    miniBudgetSavingsLinks: data.miniBudgetSavingsLinks ?? [],
    miniBudgetReleases: data.miniBudgetReleases ?? [],
  };
}

export const MIGRATIONS: Migrations = {
  /** Money locations can belong to a past paycheck; existing ones are today's balances. */
  2: (data) => ({
    ...data,
    moneyLocations: data.moneyLocations?.map((row) => ({ periodId: null, ...row })),
  }),
  /** Allowances can be marked flexible (trimmed first when money is short); existing ones aren't. */
  3: (data) => ({
    ...data,
    categories: data.categories?.map((row) => ({ flexible: false, ...row })),
  }),
  /** Allowances become their own list; purchases and limits point at an allowance, not a category. */
  4: (data) => {
    const renameToAllowance = ({ categoryId, ...row }: Row): Row => ({
      ...row,
      allowanceId: categoryId,
    });
    const purchases = data.purchases?.map(renameToAllowance);
    const spendingLimits = data.spendingLimits?.map(renameToAllowance);
    const categories = data.categories ?? [];
    const created = createAllowancesFromCategories(
      categories as never,
      (purchases ?? []) as never,
      (spendingLimits ?? []) as never,
    );
    const metaById = new Map(categories.map((row) => [row.id, row]));
    return {
      ...data,
      categories: data.categories?.map(({ flexible: _flexible, ...row }) => row),
      purchases,
      spendingLimits,
      allowances: created.map((allowance) => {
        const meta = metaById.get(allowance.id);
        return {
          updatedAt: meta?.updatedAt,
          updatedBy: meta?.updatedBy,
          deleted: false,
          ...allowance,
        };
      }),
    };
  },
  /** Bills and debts can link to where we pay them online; existing ones have no link yet. */
  5: (data) => ({
    ...data,
    bills: data.bills?.map((row) => ({ paymentUrl: '', ...row })),
    debts: data.debts?.map((row) => ({ paymentUrl: '', ...row })),
  }),
  /**
   * Bills can be marked as a planned payoff, and money locations can be left out of the bank
   * check. Purchases may now have no allowance (no change to existing rows).
   */
  6: (data) => ({
    ...data,
    billOccurrences: data.billOccurrences?.map((row) => ({ plannedPayoff: false, ...row })),
    moneyLocations: data.moneyLocations?.map((row) => ({ countsTowardBudget: true, ...row })),
  }),
  /** Paychecks can have a corrected "From last paycheck" amount; existing ones use our estimate. */
  7: (data) => ({
    ...data,
    payPeriods: data.payPeriods?.map((row) => ({ carryoverCents: null, ...row })),
  }),
  /** Allowances can be set per month; existing ones stay per paycheck. */
  8: (data) => ({
    ...data,
    allowances: data.allowances?.map((row) => ({ frequency: 'paycheck', ...row })),
  }),
  /** Monthly allowances can go on one paycheck of the month; existing ones stay split. */
  9: (data) => ({
    ...data,
    allowances: data.allowances?.map((row) => ({ monthPaycheck: 'split', ...row })),
  }),
  /** Paychecks can have a balance correction; existing ones have none. */
  10: (data) => ({
    ...data,
    payPeriods: data.payPeriods?.map((row) => ({ balanceCorrectionCents: null, ...row })),
  }),
  /** Savings goals can have a regular amount; existing ones have none, per paycheck. */
  11: (data) => ({
    ...data,
    savingsGoals: data.savingsGoals?.map((row) => ({
      regularAmountCents: 0,
      frequency: 'paycheck',
      monthPaycheck: 'split',
      ...row,
    })),
  }),
  /** Allowances can be mini budgets; existing ones stay regular and purchases have no line. */
  12: (data) => ({
    ...data,
    allowances: data.allowances?.map((row) => ({
      kind: 'regular',
      startDate: null,
      endDate: null,
      otherMoneyCents: 0,
      splitMode: 'dollars',
      ...row,
    })),
    purchases: data.purchases?.map((row) => ({ miniBudgetLineId: null, ...row })),
  }),
  /** Purchases can say where they were bought; existing ones are copied from notes by the app. */
  13: (data) => ({
    ...data,
    purchases: data.purchases?.map((row) => ({ merchant: '', ...row })),
  }),
  /** One purchase can be split into parts that share a split id; existing ones aren't split. */
  14: (data) => ({
    ...data,
    purchases: data.purchases?.map((row) => ({ splitId: null, ...row })),
  }),
  /** Reservations are separate from actual savings; old set-asides have unknown movement. */
  15: (data) => ({
    ...data,
    savingsPlans: data.savingsPlans ?? [],
    miniBudgetFunding: data.miniBudgetFunding?.map((row) => ({
      transferStatus: 'untracked',
      transferredCents: 0,
      ...row,
    })),
  }),
  16: migrateMiniBudgetLedger,
  /** Existing purchases retain their funding history; no move is inferred from legacy data. */
  17: (data) => ({
    ...data,
    purchases: data.purchases?.map((row) => ({ allowanceCoverage: null, ...row })),
    allowanceFundingChanges: data.allowanceFundingChanges ?? [],
  }),
  /** Allowances remember when they were archived; older ones fall back to their last change. */
  18: (data) => ({
    ...data,
    allowances: data.allowances?.map((row) => ({ archivedOn: null, ...row })),
  }),
};

export function migrateSnapshot(
  data: Snapshot,
  fromVersion: number,
  {
    migrations = MIGRATIONS,
    toVersion = SCHEMA_VERSION,
  }: { migrations?: Migrations; toVersion?: number } = {},
): Snapshot {
  if (fromVersion > toVersion) {
    throw new Error(
      `This data was saved by a newer version of Budget Buddy (v${fromVersion}). Reload to update the app.`,
    );
  }
  let result = data;
  for (let version = fromVersion + 1; version <= toVersion; version += 1) {
    const step = migrations[version];
    if (!step) throw new Error(`Missing data migration to version ${version}.`);
    result = step(result);
  }
  return result;
}

import { z } from 'zod';
import {
  CentsSchema,
  EntityBaseSchema,
  IdSchema,
  NonNegativeCentsSchema,
  PlainDateSchema,
  PositiveCentsSchema,
} from './common';
import { ScheduleSchema } from './schedule';

const NameSchema = z.string().trim().min(1);
const NotesSchema = z.string().default('');
const NullableDateSchema = PlainDateSchema.nullable().default(null);

export const CategorySchema = EntityBaseSchema.extend({
  name: NameSchema,
  archived: z.boolean().default(false),
});

/** Money set aside each paycheck (or each month) for everyday spending (groceries, gas, fun money). */
export const AllowanceSchema = EntityBaseSchema.extend({
  name: NameSchema,
  /** Optional label shared with bills and debts, e.g. "Credit cards". */
  categoryId: IdSchema.nullable().default(null),
  /** Fun money we can trim when a paycheck runs short (vs. must-haves like groceries). */
  flexible: z.boolean().default(false),
  /** "month" amounts are split evenly across the paychecks that start in each month. */
  frequency: z.enum(['paycheck', 'month']).default('paycheck'),
  /** For monthly allowances: the paycheck of the month it goes on, or split across them all. */
  monthPaycheck: z.enum(['split', 'first', 'second']).default('split'),
  archived: z.boolean().default(false),
  /** The day it was archived, so paychecks that ended before then keep it (decision 0057). */
  archivedOn: NullableDateSchema.optional(),
  /** A mini budget is a one-off pot (e.g. Christmas) split into groups and lines (decision 0043). */
  kind: z.enum(['regular', 'miniBudget']).default('regular'),
  /** Mini budgets only: the spending window. */
  startDate: NullableDateSchema,
  endDate: NullableDateSchema,
  /** Mini budgets only: money that isn't from a paycheck or savings. */
  otherMoneyCents: NonNegativeCentsSchema.default(0),
  /** Mini budgets only: whether group amounts are entered as dollars or percent of the total. */
  splitMode: z.enum(['dollars', 'percent']).default('dollars'),
  spendingTargetCents: NonNegativeCentsSchema.nullable().optional(),
  otherMoneyAvailableDate: NullableDateSchema.optional(),
  otherMoneyExcludedPurchaseIds: z.array(IdSchema).default([]).optional(),
});

/** Fields shared by bills and debts (both are scheduled and appear in pay periods). */
const ScheduledCostFields = {
  name: NameSchema,
  categoryId: IdSchema,
  amountKind: z.enum(['fixed', 'estimated']),
  autoPay: z.boolean(),
  /** Days after the due date it can still be paid safely. Used by bill balancing. */
  graceDays: z.int().min(0).max(60),
  schedule: ScheduleSchema,
  endDate: NullableDateSchema,
  notes: NotesSchema,
  active: z.boolean().default(true),
  /** Where we log in to pay (a web address), or '' for none. Never a password. */
  paymentUrl: z.string().default(''),
};

export const BillSchema = EntityBaseSchema.extend({
  ...ScheduledCostFields,
  type: z.enum(['bill', 'plannedExpense']),
  amountCents: NonNegativeCentsSchema,
});

export const DebtSchema = EntityBaseSchema.extend({
  ...ScheduledCostFields,
  balanceCents: NonNegativeCentsSchema,
  aprPercent: z.number().min(0).max(100),
  minimumPaymentCents: NonNegativeCentsSchema,
  plannedPaymentCents: NonNegativeCentsSchema,
});

export const INCOME_SOURCES = [
  'paycheck',
  'venmo',
  'bakery',
  'farmStand',
  'market',
  'other',
] as const;
export const IncomeSourceKindSchema = z.enum(INCOME_SOURCES);

/** Recurring income (e.g. the biweekly paycheck). */
export const IncomeSourceSchema = EntityBaseSchema.extend({
  name: NameSchema,
  source: IncomeSourceKindSchema,
  amountCents: NonNegativeCentsSchema,
  schedule: ScheduleSchema,
  endDate: NullableDateSchema,
  notes: NotesSchema,
  active: z.boolean().default(true),
});

export const PayPeriodSchema = EntityBaseSchema.extend({
  startDate: PlainDateSchema,
  endDate: PlainDateSchema,
  leftoverChoice: z.enum(['rolled', 'saved', 'left']).nullable().default(null),
  leftoverAmountCents: CentsSchema.nullable().default(null),
  status: z.enum(['open', 'closed']).default('open'),
  /** What we typed in for "From last paycheck"; null uses our estimate. */
  carryoverCents: CentsSchema.nullable().default(null),
  /** How much more (above zero) or less (below zero) we really have than the app expects. */
  balanceCorrectionCents: CentsSchema.nullable().default(null),
});

/** One scheduled bill or debt payment in one pay period. */
export const BillOccurrenceSchema = EntityBaseSchema.extend({
  itemId: IdSchema,
  itemKind: z.enum(['bill', 'debt']),
  name: NameSchema,
  categoryId: IdSchema,
  dueDate: PlainDateSchema,
  originalDueDate: PlainDateSchema,
  periodId: IdSchema,
  plannedAmountCents: NonNegativeCentsSchema,
  actualAmountCents: NonNegativeCentsSchema.nullable().default(null),
  isPaid: z.boolean().default(false),
  paidDate: NullableDateSchema,
  /** "auto" for auto-pay, otherwise the email of who marked it paid. */
  paidBy: z.string().nullable().default(null),
  /** Set when a balancing suggestion is accepted, so it isn't moved again unasked. */
  locked: z.boolean().default(false),
  notes: NotesSchema,
  /** We plan to pay this off, so it leaves money out for this paycheck only (still listed). */
  plannedPayoff: z.boolean().default(false),
});

/** One expected or one-off income payment. */
export const IncomeEntrySchema = EntityBaseSchema.extend({
  sourceId: IdSchema.nullable().default(null),
  source: IncomeSourceKindSchema,
  name: NameSchema,
  date: PlainDateSchema,
  periodId: IdSchema,
  /** Below zero only for a shortfall carried over from the last pay period. */
  expectedCents: CentsSchema,
  actualCents: CentsSchema.nullable().default(null),
  isReceived: z.boolean().default(false),
  notes: NotesSchema,
});

export const PurchaseSchema = EntityBaseSchema.extend({
  date: PlainDateSchema,
  amountCents: PositiveCentsSchema,
  /** null = an unassigned expense (not part of any allowance). */
  allowanceId: IdSchema.nullable().default(null),
  periodId: IdSchema,
  note: z.string().default(''),
  /** Email of who logged it (updatedBy changes on later edits). */
  enteredBy: z.string().default(''),
  /** For mini budget purchases: the line it's for. null = "Not planned yet". */
  miniBudgetLineId: IdSchema.nullable().default(null),
  /** Where it was bought, e.g. "Maverik". Blank = not filled in. */
  merchant: z.string().default(''),
  /** Parts of one split purchase share this id; null = not split. */
  splitId: IdSchema.nullable().default(null),
  allowanceCoverage: z
    .object({
      changeId: IdSchema,
      windowId: IdSchema.nullable(),
      coveredCents: NonNegativeCentsSchema,
      directCents: NonNegativeCentsSchema,
    })
    .nullable()
    .optional(),
});

const AllowanceFundingPurchaseSchema = z
  .object({
    purchaseId: IdSchema,
    date: PlainDateSchema,
    periodId: IdSchema,
    amountCents: PositiveCentsSchema,
    updatedAt: z.iso.datetime(),
    coverage: z.array(
      z.object({
        windowId: IdSchema,
        periodId: IdSchema,
        amountCents: NonNegativeCentsSchema,
      }),
    ),
    directCents: NonNegativeCentsSchema,
  })
  .refine(
    (purchase) =>
      purchase.amountCents ===
      purchase.coverage.reduce((total, coverage) => total + coverage.amountCents, 0) +
        purchase.directCents,
    {
      message: 'Purchase coverage and direct money must equal the purchase amount.',
      path: ['amountCents'],
    },
  );

const AllowanceFundingEntrySchema = z
  .object({
    allowanceId: IdSchema,
    windowId: IdSchema,
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a month written YYYY-MM'),
    sourcePeriodId: IdSchema,
    amountCents: NonNegativeCentsSchema,
    protectedCents: NonNegativeCentsSchema,
    movableCents: PositiveCentsSchema,
    legacyPaycheck: z.enum(['first', 'second']),
    parentChangeId: IdSchema.nullable(),
    purchases: z.array(AllowanceFundingPurchaseSchema),
  })
  .refine((entry) => entry.amountCents === entry.protectedCents + entry.movableCents, {
    message: 'Protected and movable money must equal the funding amount.',
    path: ['amountCents'],
  });

/** One complete command for a grouped funding move; history is retained in new command rows. */
export const AllowanceFundingChangeSchema = EntityBaseSchema.extend({
  proposal: z
    .object({
      destinationPeriodId: IdSchema,
      effectiveDate: PlainDateSchema,
      scope: z.enum(['once', 'future']),
      placement: z.enum(['first', 'second', 'last']),
      entries: z.array(AllowanceFundingEntrySchema).min(1),
      resolves: z.array(IdSchema),
    })
    .superRefine((proposal, context) => {
      const allowanceIds = new Set<string>();
      const purchaseIds = new Set<string>();
      proposal.entries.forEach((entry, entryIndex) => {
        if (allowanceIds.has(entry.allowanceId)) {
          context.addIssue({
            code: 'custom',
            message: 'Each allowance must appear only once in a funding move.',
            path: ['entries', entryIndex, 'allowanceId'],
          });
        }
        allowanceIds.add(entry.allowanceId);
        entry.purchases.forEach((purchase, purchaseIndex) => {
          if (purchaseIds.has(purchase.purchaseId)) {
            context.addIssue({
              code: 'custom',
              message: 'Each purchase must appear only once in a funding move.',
              path: ['entries', entryIndex, 'purchases', purchaseIndex, 'purchaseId'],
            });
          }
          purchaseIds.add(purchase.purchaseId);
        });
      });
    }),
});

/** A per-period spending limit. periodId null = the default for every period. */
export const SpendingLimitSchema = EntityBaseSchema.extend({
  allowanceId: IdSchema,
  amountCents: NonNegativeCentsSchema,
  periodId: IdSchema.nullable().default(null),
});

export const SavingsGoalSchema = EntityBaseSchema.extend({
  name: NameSchema,
  balanceCents: CentsSchema,
  targetCents: NonNegativeCentsSchema.nullable().default(null),
  targetDate: NullableDateSchema,
  /** How much to set aside each paycheck or month (0 = no regular amount). */
  regularAmountCents: NonNegativeCentsSchema.default(0),
  frequency: z.enum(['paycheck', 'month']).default('paycheck'),
  /** For monthly goals: which paycheck of the month sets the money aside. */
  monthPaycheck: z.enum(['split', 'first', 'second']).default('split'),
});

export const SavingsActivitySchema = EntityBaseSchema.extend({
  goalId: IdSchema,
  date: PlainDateSchema,
  amountCents: CentsSchema,
  periodId: IdSchema.nullable().default(null),
  note: z.string().default(''),
  miniBudgetAllowanceId: IdSchema.nullable().default(null).optional(),
  miniBudgetPurchaseId: IdSchema.nullable().default(null).optional(),
  miniBudgetReleaseId: IdSchema.nullable().default(null).optional(),
  savingsLinkId: IdSchema.nullable().default(null).optional(),
});

export const SavingsPlanSchema = EntityBaseSchema.extend({
  goalId: IdSchema,
  periodId: IdSchema,
  amountCents: NonNegativeCentsSchema,
  date: PlainDateSchema,
  note: z.string().default(''),
  isTransferred: z.boolean().default(false),
  /** Retains actual movement when a revised total is still planned. */
  transferredCents: NonNegativeCentsSchema.optional(),
  /** Actual increments keep their own dates when a plan is topped up later. */
  transferredLots: z
    .array(z.object({ date: PlainDateSchema, cents: PositiveCentsSchema }))
    .optional(),
});

export const MiniBudgetGroupSchema = EntityBaseSchema.extend({
  allowanceId: IdSchema,
  name: NameSchema,
  sortOrder: z.number().int().default(0),
});

export const MiniBudgetLineSchema = EntityBaseSchema.extend({
  allowanceId: IdSchema,
  groupId: IdSchema,
  name: NameSchema,
  plannedCents: NonNegativeCentsSchema.default(0),
  sortOrder: z.number().int().default(0),
});

/** Money going into a mini budget: from a paycheck, from a savings goal, or other money. */
export const MiniBudgetFundingSchema = EntityBaseSchema.extend({
  allowanceId: IdSchema,
  source: z.enum(['paycheck', 'savings', 'other']),
  periodId: IdSchema.nullable().default(null),
  goalId: IdSchema.nullable().default(null),
  amountCents: PositiveCentsSchema,
  transferStatus: z.enum(['planned', 'transferred', 'notNeeded', 'untracked']).default('untracked'),
  transferredCents: NonNegativeCentsSchema.default(0),
  sourceKind: z
    .enum([
      'paycheckReservation',
      'manualSavings',
      'otherMoney',
      'linkedOpening',
      'linkedPlan',
      'linkedDeposit',
    ])
    .nullable()
    .default(null)
    .optional(),
  availableDate: NullableDateSchema.optional(),
  sourceRecordId: IdSchema.nullable().default(null).optional(),
  savingsLinkId: IdSchema.nullable().default(null).optional(),
  excludedPurchaseIds: z.array(IdSchema).default([]).optional(),
  migrationState: z
    .enum(['ready', 'needsAvailability', 'sourceReview'])
    .default('ready')
    .optional(),
}).refine(
  (row) =>
    (row.source !== 'paycheck' || row.periodId !== null) &&
    (row.source !== 'savings' || row.goalId !== null) &&
    (!row.sourceKind?.startsWith('linked') ||
      (row.goalId != null && row.savingsLinkId != null && row.source === 'savings')) &&
    (!['linkedPlan', 'linkedDeposit'].includes(row.sourceKind ?? '') ||
      row.sourceRecordId != null) &&
    (row.sourceKind !== 'paycheckReservation' || row.source === 'paycheck') &&
    (row.sourceKind !== 'manualSavings' || row.source === 'savings') &&
    (row.sourceKind !== 'otherMoney' || row.source === 'other'),
  { message: 'Funding needs its matching paycheck, savings goal, link, and source record.' },
);

export const MiniBudgetSavingsLinkSchema = EntityBaseSchema.extend({
  allowanceId: IdSchema,
  goalId: IdSchema,
  linkedDate: PlainDateSchema,
  unlinkedDate: NullableDateSchema,
  preservedPurchaseIds: z.array(IdSchema).default([]),
  openingFundingId: IdSchema.nullable().default(null),
}).refine((row) => row.unlinkedDate === null || row.unlinkedDate >= row.linkedDate, {
  message: 'Unlinked date cannot be before linked date.',
});

export const MiniBudgetReleaseSchema = EntityBaseSchema.extend({
  allowanceId: IdSchema,
  date: PlainDateSchema,
  amountCents: PositiveCentsSchema,
  destination: z.enum(['paycheck', 'savings']),
  periodId: IdSchema.nullable().default(null),
  goalId: IdSchema.nullable().default(null),
  sources: z.array(z.object({ fundingId: IdSchema, cents: PositiveCentsSchema })).min(1),
}).refine(
  (row) =>
    (row.destination === 'paycheck' ? row.periodId !== null : row.goalId !== null) &&
    row.sources.reduce((total, source) => total + source.cents, 0) === row.amountCents &&
    new Set(row.sources.map((source) => source.fundingId)).size === row.sources.length,
  { message: 'Release sources must be unique, total the amount, and name the destination.' },
);

/** Where our money is: a nickname and balance only. Never account numbers. */
export const MoneyLocationSchema = EntityBaseSchema.extend({
  nickname: NameSchema,
  balanceCents: CentsSchema,
  /** null = where our money is now; a pay period id = what it was in that past paycheck. */
  periodId: IdSchema.nullable().default(null),
  /** No longer used (the bank check was removed, decision 0038). Kept so the sheet column still reads. */
  countsTowardBudget: z.boolean().default(true),
});

/** Key/value app settings shared by both of us (id is the setting name). */
export const SettingSchema = EntityBaseSchema.extend({
  value: z.string(),
});

export const ENTITY_SCHEMAS = {
  categories: CategorySchema,
  allowances: AllowanceSchema,
  allowanceFundingChanges: AllowanceFundingChangeSchema,
  bills: BillSchema,
  debts: DebtSchema,
  incomeSources: IncomeSourceSchema,
  payPeriods: PayPeriodSchema,
  billOccurrences: BillOccurrenceSchema,
  incomeEntries: IncomeEntrySchema,
  purchases: PurchaseSchema,
  spendingLimits: SpendingLimitSchema,
  savingsGoals: SavingsGoalSchema,
  savingsActivity: SavingsActivitySchema,
  savingsPlans: SavingsPlanSchema,
  miniBudgetGroups: MiniBudgetGroupSchema,
  miniBudgetLines: MiniBudgetLineSchema,
  miniBudgetFunding: MiniBudgetFundingSchema,
  miniBudgetSavingsLinks: MiniBudgetSavingsLinkSchema,
  miniBudgetReleases: MiniBudgetReleaseSchema,
  moneyLocations: MoneyLocationSchema,
  settings: SettingSchema,
} as const;

export type EntityName = keyof typeof ENTITY_SCHEMAS;
export const ENTITY_NAMES = Object.keys(ENTITY_SCHEMAS) as EntityName[];
/** The stored (parsed) shape of an entity. */
export type EntityOf<Name extends EntityName> = z.output<(typeof ENTITY_SCHEMAS)[Name]>;
/** What callers pass to save: defaults may be left out; updatedAt/updatedBy are filled in. */
export type EntityInput<Name extends EntityName> = Omit<
  z.input<(typeof ENTITY_SCHEMAS)[Name]>,
  'updatedAt' | 'updatedBy'
>;

export type Category = EntityOf<'categories'>;
export type Allowance = EntityOf<'allowances'>;
export type AllowanceFundingChange = EntityOf<'allowanceFundingChanges'>;
export type Bill = EntityOf<'bills'>;
export type Debt = EntityOf<'debts'>;
export type IncomeSource = EntityOf<'incomeSources'>;
export type IncomeSourceKind = z.infer<typeof IncomeSourceKindSchema>;
export type PayPeriod = EntityOf<'payPeriods'>;
export type BillOccurrence = EntityOf<'billOccurrences'>;
export type IncomeEntry = EntityOf<'incomeEntries'>;
export type Purchase = EntityOf<'purchases'>;
export type SpendingLimit = EntityOf<'spendingLimits'>;
export type SavingsGoal = EntityOf<'savingsGoals'>;
export type SavingsActivity = EntityOf<'savingsActivity'>;
export type SavingsPlan = EntityOf<'savingsPlans'>;
export type MiniBudgetGroup = EntityOf<'miniBudgetGroups'>;
export type MiniBudgetLine = EntityOf<'miniBudgetLines'>;
export type MiniBudgetFunding = EntityOf<'miniBudgetFunding'>;
export type MiniBudgetSavingsLink = EntityOf<'miniBudgetSavingsLinks'>;
export type MiniBudgetRelease = EntityOf<'miniBudgetReleases'>;
export type MoneyLocation = EntityOf<'moneyLocations'>;
export type Setting = EntityOf<'settings'>;

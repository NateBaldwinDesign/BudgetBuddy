import { createId } from '../../functions/createId';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { MonthPaycheck } from '../../functions/monthlyAllowances';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import { goalPaymentId, listGoalSavingsForPeriod } from '../../functions/planGoalSavings';
import {
  ENTITY_SCHEMAS,
  PlainDateSchema,
  SavingsActivitySchema,
  SavingsGoalSchema,
  type EntityOf,
  type SavingsPlan,
} from '../schemas';
import { getDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import {
  useMoneyLocationsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
} from './entityStores';
import { listPeriods } from './listPeriods';
import {
  excludedMiniBudgetPurchaseIds,
  MINI_BUDGET_FINANCE_TABLES,
  publishFinanceChange,
  readFinanceRows,
  readMiniBudgetAccounting,
  withMiniBudgetAccounting,
} from './miniBudgetReserveActions';

function readStoredSavingsRow<Name extends 'savingsPlans' | 'savingsActivity' | 'savingsGoals'>(
  entity: Name,
  row: unknown,
): EntityOf<Name> {
  const parsed = ENTITY_SCHEMAS[entity].safeParse(row);
  if (!parsed.success)
    throw new Error(
      'Saved savings information could not be read. Check your savings before editing.',
    );
  return parsed.data as EntityOf<Name>;
}

export interface SavingsGoalDetails {
  /** Leave out to add a new goal. */
  id?: string | undefined;
  name: string;
  balanceCents: number;
  targetCents: number | null;
  targetDate: PlainDate | null;
  regularAmountCents?: number;
  frequency?: 'paycheck' | 'month';
  monthPaycheck?: MonthPaycheck;
}

/** Adds or edits a savings goal. Returns its id. */
export async function saveSavingsGoal(details: SavingsGoalDetails): Promise<string> {
  return withMiniBudgetAccounting(async () => {
    const id = details.id ?? createId();
    const existing = (await readFinanceRows('savingsGoals')).find((row) => row.id === id);
    const linked = (await readFinanceRows('miniBudgetSavingsLinks')).some(
      (row) => !row.deleted && !row.unlinkedDate && row.goalId === id,
    );
    if (linked && existing && existing.balanceCents !== details.balanceCents)
      throw new Error(
        'This goal is linked to a mini budget. Record a dated savings activity instead of editing its balance.',
      );
    await saveEntity('savingsGoals', { ...details, id });
    return id;
  });
}

export async function removeSavingsGoal(id: string): Promise<void> {
  return withMiniBudgetAccounting(async () => {
    if (
      (await readFinanceRows('miniBudgetSavingsLinks')).some(
        (row) => !row.deleted && !row.unlinkedDate && row.goalId === id,
      )
    )
      throw new Error('Unlink this mini budget before removing its savings goal.');
    await deleteSavingsGoal(id);
  });
}

async function deleteSavingsGoal(id: string): Promise<void> {
  const database = getDatabase();
  const removed = await database.transaction(
    'rw',
    [database.savingsGoals, database.savingsPlans, database.outbox],
    async () => {
      const plans = new Map(
        [
          ...useSavingsPlansStore.getState().list(),
          ...(await database.savingsPlans.where('goalId').equals(id).toArray()),
        ].map((row) => [row.id, row]),
      );
      if (
        [...plans.values()].some(
          (row) => row.goalId === id && !row.deleted && row.amountCents > 0 && !row.isTransferred,
        )
      )
        throw new Error('Resolve this goal’s planned savings before deleting it.');
      const current =
        (await database.savingsGoals.get(id)) ?? useSavingsGoalsStore.getState().byId[id];
      return current ? saveEntity('savingsGoals', { ...current, deleted: true }) : undefined;
    },
  );
  if (removed)
    publishFinanceChange(() =>
      useSavingsGoalsStore.setState((state) => ({
        byId: { ...state.byId, [id]: removed },
      })),
    );
}

export interface SavingsPlanDetails {
  id?: string;
  goalId: string;
  periodId?: string;
  amountCents: number;
  date: PlainDate;
  note: string;
  isTransferred: boolean;
  /** Explicitly undo the matching recorded movement, rather than merely revise the plan. */
  reverseTransfer?: boolean;
}

/**
 * Saves a reservation and its matching actual movement atomically. Returns null on success,
 * or a validation message. Changing back to planned does not undo money already recorded.
 */
export async function saveSavingsPlan(details: SavingsPlanDetails): Promise<string | null> {
  return withMiniBudgetAccounting(() => savePlan(details));
}

async function savePlan(details: SavingsPlanDetails): Promise<string | null> {
  if (!Number.isSafeInteger(details.amountCents) || details.amountCents < 0)
    return 'Enter an amount of zero or more.';
  if (!PlainDateSchema.safeParse(details.date).success) return 'Enter a valid date.';
  if (details.id !== undefined && !details.id.trim()) return 'Choose a valid savings entry.';
  const periods = (await readFinanceRows('payPeriods')).filter((row) => !row.deleted);
  const period =
    details.periodId !== undefined
      ? periods.find((row) => row.id === details.periodId)
      : findPeriodForDate(details.date, periods);
  if (!period || details.date < period.startDate || details.date > period.endDate)
    return 'Pick a date inside one of your pay periods.';
  const goal = (await readFinanceRows('savingsGoals')).find((row) => row.id === details.goalId);
  if (!goal || goal.deleted) return 'Pick an existing savings goal.';
  if (details.isTransferred && details.date > todayPlainDate())
    return 'Choose planned savings for a future date. Record the transfer after it happens.';
  if (details.reverseTransfer && details.isTransferred)
    return 'Choose planned savings when reversing a transfer.';
  const existing = details.id
    ? (await readFinanceRows('savingsPlans')).find((row) => row.id === details.id)
    : undefined;
  const actual = details.id
    ? (await readFinanceRows('savingsActivity')).find((row) => row.id === details.id)
    : undefined;
  if (
    (existing &&
      details.id === goalPaymentId(existing.goalId, existing.periodId) &&
      (existing.goalId !== details.goalId || existing.periodId !== period.id)) ||
    (actual && !actual.deleted && (actual.goalId !== goal.id || actual.periodId !== period.id))
  )
    return 'Keep this recorded contribution with its original goal and paycheck.';
  await writeSavingsPlan({ ...details, id: details.id ?? createId(), periodId: period.id });
  return null;
}

async function writeSavingsPlan(
  details: SavingsPlanDetails & { id: string; periodId: string },
): Promise<void> {
  if (details.isTransferred && details.date > todayPlainDate())
    throw new Error(
      'Choose planned savings for a future date. Record the transfer after it happens.',
    );
  const database = getDatabase();
  const saved = await database.transaction(
    'rw',
    [...MINI_BUDGET_FINANCE_TABLES.map((name) => database.entityTable(name)), database.outbox],
    async () => {
      const currentGoal = SavingsGoalSchema.safeParse(
        (await database.savingsGoals.get(details.goalId)) ??
          useSavingsGoalsStore.getState().byId[details.goalId],
      );
      if (!currentGoal.success || currentGoal.data.deleted)
        throw new Error('This savings goal is no longer available. Pick another goal.');
      const rawPlan =
        (await database.savingsPlans.get(details.id)) ??
        useSavingsPlansStore.getState().byId[details.id];
      const previousPlan = rawPlan ? readStoredSavingsRow('savingsPlans', rawPlan) : undefined;
      const rawActivity =
        (await database.savingsActivity.get(details.id)) ??
        useSavingsActivityStore.getState().byId[details.id];
      const previousActivity = rawActivity
        ? readStoredSavingsRow('savingsActivity', rawActivity)
        : undefined;
      if (
        (previousPlan &&
          details.id === goalPaymentId(previousPlan.goalId, previousPlan.periodId) &&
          (previousPlan.goalId !== details.goalId || previousPlan.periodId !== details.periodId)) ||
        (previousActivity &&
          !previousActivity.deleted &&
          (previousActivity.goalId !== details.goalId ||
            previousActivity.periodId !== details.periodId))
      )
        throw new Error('Keep this recorded contribution with its original goal and paycheck.');
      const previousCents =
        previousActivity && !previousActivity.deleted
          ? previousActivity.amountCents
          : previousPlan && !previousPlan.deleted
            ? (previousPlan.transferredCents ??
              (previousPlan.isTransferred ? previousPlan.amountCents : 0))
            : 0;
      const transferredCents = details.isTransferred
        ? details.amountCents
        : details.reverseTransfer
          ? 0
          : previousCents;
      await protectLinkedPlan(details.id, details.amountCents, transferredCents);
      const transferredLots = reviseTransferLots(
        previousPlan?.transferredLots,
        previousCents,
        previousActivity?.date ?? previousPlan?.date ?? details.date,
        transferredCents,
        details.date,
      );
      let activity;
      if (details.isTransferred || (details.reverseTransfer && previousActivity)) {
        activity = await saveEntity('savingsActivity', {
          id: details.id,
          goalId: details.goalId,
          periodId: details.periodId,
          amountCents: transferredCents,
          date: details.date,
          note: details.note.trim(),
          deleted: !details.isTransferred,
        });
      }
      const plan = await saveEntity('savingsPlans', {
        id: details.id,
        goalId: details.goalId,
        periodId: details.periodId,
        amountCents: details.amountCents,
        date: details.date,
        note: details.note.trim(),
        isTransferred: details.isTransferred,
        transferredCents,
        transferredLots,
        deleted: false,
      });
      const goal =
        transferredCents !== previousCents
          ? await saveEntity('savingsGoals', {
              ...currentGoal.data,
              balanceCents: currentGoal.data.balanceCents + transferredCents - previousCents,
            })
          : undefined;
      return { plan, activity, goal };
    },
  );
  publishFinanceChange(() =>
    useSavingsPlansStore.setState((state) => ({
      byId: { ...state.byId, [saved.plan.id]: saved.plan },
    })),
  );
  if (saved.activity) {
    const activity = saved.activity;
    publishFinanceChange(() =>
      useSavingsActivityStore.setState((state) => ({
        byId: { ...state.byId, [activity.id]: activity },
      })),
    );
  }
  if (saved.goal) {
    const goal = saved.goal;
    publishFinanceChange(() =>
      useSavingsGoalsStore.setState((state) => ({ byId: { ...state.byId, [goal.id]: goal } })),
    );
  }
}

/** Cancellation is confirmed by the caller; a recurring zero override prevents recreation. */
export async function removeSavingsPlan(id: string): Promise<void> {
  return withMiniBudgetAccounting(() => deleteSavingsPlan(id));
}

async function deleteSavingsPlan(id: string): Promise<void> {
  const database = getDatabase();
  const saved = await database.transaction(
    'rw',
    [...MINI_BUDGET_FINANCE_TABLES.map((name) => database.entityTable(name)), database.outbox],
    async () => {
      const rawPlan =
        (await database.savingsPlans.get(id)) ?? useSavingsPlansStore.getState().byId[id];
      if (!rawPlan) return null;
      const plan = readStoredSavingsRow('savingsPlans', rawPlan);
      if (plan.deleted) return null;
      await protectLinkedPlan(id, 0, 0);
      const rawActivity =
        (await database.savingsActivity.get(id)) ?? useSavingsActivityStore.getState().byId[id];
      const previousActivity = rawActivity
        ? readStoredSavingsRow('savingsActivity', rawActivity)
        : undefined;
      const previousCents =
        previousActivity && !previousActivity.deleted
          ? previousActivity.amountCents
          : (plan.transferredCents ?? (plan.isTransferred ? plan.amountCents : 0));
      let goal;
      if (previousCents !== 0) {
        const currentGoal = SavingsGoalSchema.safeParse(
          (await database.savingsGoals.get(plan.goalId)) ??
            useSavingsGoalsStore.getState().byId[plan.goalId],
        );
        if (!currentGoal.success || currentGoal.data.deleted)
          throw new Error('Restore this savings goal before removing its recorded transfer.');
        goal = await saveEntity('savingsGoals', {
          ...currentGoal.data,
          balanceCents: currentGoal.data.balanceCents - previousCents,
        });
      }
      const activity =
        previousActivity && !previousActivity.deleted
          ? await saveEntity('savingsActivity', { ...previousActivity, deleted: true })
          : undefined;
      const removedPlan = await saveEntity('savingsPlans', {
        ...plan,
        ...(id === goalPaymentId(plan.goalId, plan.periodId)
          ? { amountCents: 0, transferredCents: 0, isTransferred: false }
          : {}),
        deleted: id !== goalPaymentId(plan.goalId, plan.periodId),
        transferredLots: [],
      });
      return { plan: removedPlan, goal, activity };
    },
  );
  if (!saved) return;
  publishFinanceChange(() =>
    useSavingsPlansStore.setState((state) => ({
      byId: { ...state.byId, [saved.plan.id]: saved.plan },
    })),
  );
  if (saved.goal) {
    const goal = saved.goal;
    publishFinanceChange(() =>
      useSavingsGoalsStore.setState((state) => ({ byId: { ...state.byId, [goal.id]: goal } })),
    );
  }
  if (saved.activity) {
    const activity = saved.activity;
    publishFinanceChange(() =>
      useSavingsActivityStore.setState((state) => ({
        byId: { ...state.byId, [activity.id]: activity },
      })),
    );
  }
}

/** Backfill actual history, then freeze only today's recurring reservations. Never moves money. */
export async function ensureSavingsPlans(today: PlainDate): Promise<void> {
  return withMiniBudgetAccounting(() => ensurePlans(today));
}

async function ensurePlans(today: PlainDate): Promise<void> {
  if (!PlainDateSchema.safeParse(today).success) throw new Error('Enter a valid date.');
  const database = getDatabase();
  const created = await database.transaction(
    'rw',
    [database.savingsPlans, database.savingsActivity, database.savingsGoals, database.outbox],
    async () => {
      const plans = new Map(
        [
          ...Object.values(useSavingsPlansStore.getState().byId),
          ...(await database.savingsPlans.toArray()),
        ].map((row) => [row.id, readStoredSavingsRow('savingsPlans', row)]),
      );
      const activity = new Map(
        [
          ...Object.values(useSavingsActivityStore.getState().byId),
          ...(await database.savingsActivity.toArray()),
        ].map((row) => [row.id, readStoredSavingsRow('savingsActivity', row)]),
      );
      const saved: SavingsPlan[] = [];
      for (const row of activity.values()) {
        if (
          row.deleted ||
          !row.periodId ||
          row.amountCents < 0 ||
          row.id !== goalPaymentId(row.goalId, row.periodId) ||
          plans.has(row.id)
        )
          continue;
        const plan = await saveEntity('savingsPlans', {
          id: row.id,
          goalId: row.goalId,
          periodId: row.periodId,
          amountCents: row.amountCents,
          date: row.date,
          note: row.note,
          isTransferred: true,
          transferredCents: row.amountCents,
        });
        plans.set(plan.id, plan);
        saved.push(plan);
      }
      const periods = listPeriods();
      const current = findPeriodForDate(today, periods);
      if (!current || current.status === 'closed') return saved;
      const goals = new Map(
        [
          ...Object.values(useSavingsGoalsStore.getState().byId),
          ...(await database.savingsGoals.toArray()),
        ].map((row) => [row.id, readStoredSavingsRow('savingsGoals', row)]),
      );
      for (const goal of goals.values()) {
        if (goal.deleted) continue;
        const id = goalPaymentId(goal.id, current.id);
        if (plans.has(id)) continue;
        const line = listGoalSavingsForPeriod(
          [goal],
          [...activity.values()],
          current.id,
          periods,
        )[0];
        if (!line || line.plannedCents <= 0) continue;
        const plan = await saveEntity('savingsPlans', {
          id,
          goalId: goal.id,
          periodId: current.id,
          amountCents: line.plannedCents,
          date: current.startDate,
          note: '',
          isTransferred: false,
        });
        plans.set(id, plan);
        saved.push(plan);
      }
      return saved;
    },
  );
  if (created.length)
    publishFinanceChange(() =>
      useSavingsPlansStore.setState((state) => ({
        byId: { ...state.byId, ...Object.fromEntries(created.map((row) => [row.id, row])) },
      })),
    );
}

export interface SavingsActivityDetails {
  /** A fixed id makes this safe to repeat (e.g. both of us saving the same leftover). */
  id?: string;
  goalId: string;
  /** Positive to add money, negative to take it out. */
  amountCents: number;
  date: PlainDate;
  note: string;
  periodId?: string | null;
}

function reviseTransferLots(
  previousLots: readonly { date: PlainDate; cents: number }[] | undefined,
  previousCents: number,
  previousDate: PlainDate,
  nextCents: number,
  nextDate: PlainDate,
): { date: PlainDate; cents: number }[] {
  const lots = previousLots?.length
    ? previousLots.map((row) => ({ ...row }))
    : previousCents > 0
      ? [{ date: previousDate, cents: previousCents }]
      : [];
  if (nextCents > previousCents) lots.push({ date: nextDate, cents: nextCents - previousCents });
  let reduction = Math.max(0, previousCents - nextCents);
  for (let index = lots.length - 1; index >= 0 && reduction; index -= 1) {
    const lot = lots[index];
    if (!lot) continue;
    const cents = Math.min(reduction, lot.cents);
    lot.cents -= cents;
    reduction -= cents;
  }
  return lots.filter((row) => row.cents > 0);
}

async function protectLinkedPlan(
  id: string,
  amountCents: number,
  transferredCents: number,
): Promise<void> {
  const sources = (await readFinanceRows('miniBudgetFunding')).filter(
    (row) => !row.deleted && row.sourceKind === 'linkedPlan' && row.sourceRecordId === id,
  );
  if (!sources.length) return;
  const result = await readMiniBudgetAccounting();
  for (const source of sources) {
    const reserve = result.reserves.get(source.id);
    if (!reserve) continue;
    const actualConsumed =
      [...result.purchaseCoverage.values()].reduce(
        (sum, row) =>
          sum +
          row.sources
            .filter((part) => part.fundingId === source.id)
            .reduce((total, part) => total + part.actualSavingsCents, 0),
        0,
      ) +
      [...result.releaseCoverage.values()].reduce(
        (sum, row) =>
          sum +
          row
            .filter((part) => part.fundingId === source.id)
            .reduce((total, part) => total + part.actualSavingsCents, 0),
        0,
      );
    if (
      amountCents < reserve.consumedCents + reserve.releasedCents ||
      transferredCents < actualConsumed
    )
      throw new Error(
        'Keep at least the savings already spent or released. Review a historical correction first.',
      );
  }
}

/** Records money added to or taken from a goal, and updates the goal's balance. */
export async function addSavingsActivity(details: SavingsActivityDetails): Promise<void> {
  await withMiniBudgetAccounting(async () => {
    const goal = (await readFinanceRows('savingsGoals')).find((row) => row.id === details.goalId);
    if (!goal || goal.deleted) return;
    if (details.date > todayPlainDate())
      throw new Error('Record savings activity after it happens, not on a future date.');
    const id = details.id ?? createId();
    const activity = (await readFinanceRows('savingsActivity')).find((row) => row.id === id);
    if (activity && !activity.deleted) return;
    const plan = (await readFinanceRows('savingsPlans')).find(
      (row) => row.id === id && !row.deleted,
    );
    if (plan) {
      if (plan.goalId !== details.goalId || details.periodId !== plan.periodId)
        throw new Error('Keep this transfer with its original goal and paycheck.');
      await writeSavingsPlan({
        ...plan,
        isTransferred: true,
        amountCents: details.amountCents,
        date: details.date,
        note: details.note,
      });
      return;
    }
    const link = (await readFinanceRows('miniBudgetSavingsLinks')).find(
      (row) => !row.deleted && !row.unlinkedDate && row.goalId === goal.id,
    );
    if (link && details.amountCents < 0)
      throw new Error('Release mini budget reserve before withdrawing money from its linked goal.');
    const saved = await saveEntity('savingsActivity', {
      ...details,
      id,
      periodId: details.periodId ?? null,
    });
    await saveEntity('savingsGoals', {
      ...goal,
      balanceCents: goal.balanceCents + details.amountCents,
    });
    if (link && details.amountCents > 0) {
      if (details.date < link.linkedDate)
        throw new Error('Pick a deposit date on or after linking this goal.');
      await saveEntity('miniBudgetFunding', {
        id: `mini_deposit_${link.id}_${id}`,
        allowanceId: link.allowanceId,
        goalId: goal.id,
        source: 'savings',
        sourceKind: 'linkedDeposit',
        amountCents: details.amountCents,
        periodId: null,
        availableDate: details.date,
        sourceRecordId: saved.id,
        savingsLinkId: link.id,
        excludedPurchaseIds: await excludedMiniBudgetPurchaseIds(link.allowanceId),
        migrationState: 'ready',
      });
    }
  });
}

export interface GoalSavedDetails {
  goalId: string;
  periodId: string;
  amountCents: number;
  date: PlainDate;
}

export interface SavingsTransferDetails {
  goalId: string;
  amountCents: number;
  date: PlainDate;
  note: string;
}

/** Adds a transfer to the goal's saved total for its paycheck, never to purchases. */
export async function saveSavingsTransfer(details: SavingsTransferDetails): Promise<string | null> {
  return withMiniBudgetAccounting(() => saveTransfer(details));
}

async function saveTransfer(details: SavingsTransferDetails): Promise<string | null> {
  if (!Number.isSafeInteger(details.amountCents) || details.amountCents <= 0)
    return 'Enter an amount greater than zero.';
  const period = findPeriodForDate(
    details.date,
    (await readFinanceRows('payPeriods')).filter((row) => !row.deleted),
  );
  if (!period) return 'Pick a date inside one of your pay periods.';
  const goal = (await readFinanceRows('savingsGoals')).find((row) => row.id === details.goalId);
  if (!goal || goal.deleted) return 'Pick an existing savings goal.';
  if (details.date > todayPlainDate())
    return 'Record the transfer after it happens, not on a future date.';
  const database = getDatabase();
  const id = goalPaymentId(goal.id, period.id);
  const link = (await readFinanceRows('miniBudgetSavingsLinks')).find(
    (row) => !row.deleted && !row.unlinkedDate && row.goalId === goal.id,
  );
  if (link) {
    const plan = (await readFinanceRows('savingsPlans')).find(
      (row) => row.id === id && !row.deleted,
    );
    const actual = (await readFinanceRows('savingsActivity')).find(
      (row) => row.id === id && !row.deleted,
    );
    const previousCents =
      actual?.amountCents ?? plan?.transferredCents ?? (plan?.isTransferred ? plan.amountCents : 0);
    const fulfillmentCents = plan
      ? Math.min(details.amountCents, Math.max(0, plan.amountCents - previousCents))
      : 0;
    if (plan && fulfillmentCents) {
      const transferredCents = previousCents + fulfillmentCents;
      await protectLinkedPlan(id, plan.amountCents, transferredCents);
      await saveEntity('savingsActivity', {
        ...actual,
        id,
        goalId: goal.id,
        periodId: period.id,
        amountCents: transferredCents,
        date: details.date,
        note: details.note.trim() || actual?.note || 'Saved from paycheck',
        deleted: false,
      });
      await saveEntity('savingsPlans', {
        ...plan,
        transferredCents,
        transferredLots: reviseTransferLots(
          plan.transferredLots,
          previousCents,
          actual?.date ?? plan.date,
          transferredCents,
          details.date,
        ),
        isTransferred: transferredCents >= plan.amountCents,
      });
      const currentGoal = (await readFinanceRows('savingsGoals')).find((row) => row.id === goal.id);
      if (!currentGoal || currentGoal.deleted) throw new Error('Pick an existing savings goal.');
      await saveEntity('savingsGoals', {
        ...currentGoal,
        balanceCents: currentGoal.balanceCents + fulfillmentCents,
      });
    }
    const additionalCents = details.amountCents - fulfillmentCents;
    if (additionalCents)
      await addSavingsActivity({
        goalId: goal.id,
        periodId: period.id,
        amountCents: additionalCents,
        date: details.date,
        note: details.note.trim(),
      });
    return null;
  }
  const saved = await database.transaction(
    'rw',
    [database.savingsActivity, database.savingsGoals, database.savingsPlans, database.outbox],
    async () => {
      const currentGoal = SavingsGoalSchema.safeParse(
        (await database.savingsGoals.get(goal.id)) ?? goal,
      );
      if (!currentGoal.success || currentGoal.data.deleted)
        throw new Error('This savings goal is no longer available. Pick another goal.');
      const existing =
        (await database.savingsActivity.get(id)) ?? useSavingsActivityStore.getState().byId[id];
      const currentActivity = existing ? SavingsActivitySchema.safeParse(existing) : null;
      if (currentActivity && !currentActivity.success)
        throw new Error('The saved amount for this goal could not be read. Check your savings.');
      const previous = currentActivity?.data;
      const activity = await saveEntity('savingsActivity', {
        id,
        goalId: goal.id,
        periodId: period.id,
        amountCents:
          (previous && !previous.deleted ? previous.amountCents : 0) + details.amountCents,
        date: details.date,
        note: details.note.trim() || previous?.note || 'Saved from paycheck',
        deleted: false,
      });
      const updatedGoal = await saveEntity('savingsGoals', {
        ...currentGoal.data,
        balanceCents: currentGoal.data.balanceCents + details.amountCents,
      });
      const plan = await saveEntity('savingsPlans', {
        id,
        goalId: goal.id,
        periodId: period.id,
        amountCents: activity.amountCents,
        date: activity.date,
        note: activity.note,
        isTransferred: true,
        transferredCents: activity.amountCents,
        transferredLots: reviseTransferLots(
          ((await database.savingsPlans.get(id)) ?? useSavingsPlansStore.getState().byId[id])
            ?.transferredLots,
          previous && !previous.deleted ? previous.amountCents : 0,
          previous?.date ?? details.date,
          activity.amountCents,
          details.date,
        ),
        deleted: false,
      });
      return { activity, goal: updatedGoal, plan };
    },
  );
  publishFinanceChange(() =>
    useSavingsActivityStore.setState((state) => ({
      byId: { ...state.byId, [saved.activity.id]: saved.activity },
    })),
  );
  publishFinanceChange(() =>
    useSavingsGoalsStore.setState((state) => ({
      byId: { ...state.byId, [saved.goal.id]: saved.goal },
    })),
  );
  publishFinanceChange(() =>
    useSavingsPlansStore.setState((state) => ({
      byId: { ...state.byId, [saved.plan.id]: saved.plan },
    })),
  );
  return null;
}

/**
 * Checks off a goal's savings for one paycheck. Saving again changes the amount; the goal's
 * balance moves by the difference. Only this device adjusts the balance (like debt payments).
 */
export async function markGoalSaved(details: GoalSavedDetails): Promise<void> {
  return withMiniBudgetAccounting(() => markSaved(details));
}

async function markSaved(details: GoalSavedDetails): Promise<void> {
  const goal = (await readFinanceRows('savingsGoals')).find((row) => row.id === details.goalId);
  if (!goal || goal.deleted) return;
  await writeSavingsPlan({
    ...details,
    id: goalPaymentId(details.goalId, details.periodId),
    note: 'Saved from paycheck',
    isTransferred: true,
  });
}

/** Unchecks a goal's savings for one paycheck and takes the money back out of its balance. */
export async function markGoalUnsaved(goalId: string, periodId: string): Promise<void> {
  return withMiniBudgetAccounting(() => markUnsaved(goalId, periodId));
}

async function markUnsaved(goalId: string, periodId: string): Promise<void> {
  const id = goalPaymentId(goalId, periodId);
  const existing = (await readFinanceRows('savingsActivity')).find((row) => row.id === id);
  if (!existing || existing.deleted) return;
  const goal = (await readFinanceRows('savingsGoals')).find((row) => row.id === goalId);
  if (!goal || goal.deleted) return;
  const plan = (await readFinanceRows('savingsPlans')).find((row) => row.id === id);
  await writeSavingsPlan({
    id,
    goalId,
    periodId,
    date: plan?.date ?? existing.date,
    amountCents: plan?.amountCents ?? existing.amountCents,
    note: plan?.note ?? existing.note,
    isTransferred: false,
    reverseTransfer: true,
  });
}

export interface MoneyLocationDetails {
  id?: string | undefined;
  nickname: string;
  balanceCents: number;
  /** No longer used (decision 0038); kept so the sheet column still reads. */
  countsTowardBudget?: boolean;
}

/** Adds or edits a place our money is kept (a nickname and balance only). Returns its id. */
export async function saveMoneyLocation(details: MoneyLocationDetails): Promise<string> {
  const id = details.id ?? createId();
  await useMoneyLocationsStore.getState().save({ ...details, id });
  return id;
}

export async function removeMoneyLocation(id: string): Promise<void> {
  await useMoneyLocationsStore.getState().remove(id);
}

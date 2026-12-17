import { getCurrentUserEmail } from '../storage/currentUser';
import { createId } from '../../functions/createId';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { PlainDate } from '../../functions/plainDate';
import {
  allowanceMonthStartId,
  isChosenPaycheck,
  listAllowancePeriodIds,
  listMonthPeriodIds,
  paycheckFor,
} from '../../functions/monthlyAllowances';
import { listLimitsForPeriod, listMonthLimits } from '../../functions/totalLimitsForPeriod';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useCategoriesStore,
  useBillsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from './entityStores';
import { listPeriods, listVisible } from './listPeriods';
import { getMonthlyPlan } from './monthlyPlan';
import { getDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { readFinanceRows, withMiniBudgetAccounting } from './miniBudgetReserveActions';
import { resolveAllowanceFunding } from '../../functions/resolveAllowanceFunding';

export interface PurchaseDetails {
  /** Leave out to log a new purchase. */
  id?: string | undefined;
  amountCents: number;
  /** null = an unassigned expense. */
  allowanceId: string | null;
  /** Mini budgets only: the line, or null for "Not planned yet". Left out = keep it. */
  miniBudgetLineId?: string | null;
  date: PlainDate;
  /** Where it was bought; blank = not filled in. */
  merchant?: string;
  note: string;
  /** Parts of one split purchase share this; null = not split. Left out = keep it. */
  splitId?: string | null;
}

/** One part of a split purchase. */
export interface PurchasePart {
  amountCents: number;
  /** null = unassigned. */
  allowanceId: string | null;
  miniBudgetLineId?: string | null;
}

export interface SplitPurchaseDetails {
  /** The ids of the parts already saved (none for a new purchase). */
  ids: readonly string[];
  parts: readonly PurchasePart[];
  date: PlainDate;
  merchant: string;
  note: string;
}

/** Logs or edits a purchase in the pay period its date falls in. Returns a problem to show, or null. */
export async function savePurchase(details: PurchaseDetails): Promise<string | null> {
  return withMiniBudgetAccounting(() => writePurchase(details));
}

async function writePurchase(details: PurchaseDetails): Promise<string | null> {
  const period = findPeriodForDate(
    details.date,
    (await readFinanceRows('payPeriods')).filter((row) => !row.deleted),
  );
  if (!period) return 'Pick a date inside one of your pay periods.';
  const existing = details.id
    ? ((await getDatabase().purchases.get(details.id)) ??
      usePurchasesStore.getState().byId[details.id])
    : undefined;
  const input = {
    ...existing,
    id: existing?.id ?? details.id ?? createId(),
    amountCents: details.amountCents,
    allowanceId: details.allowanceId,
    miniBudgetLineId:
      details.miniBudgetLineId !== undefined
        ? details.miniBudgetLineId
        : existing?.allowanceId === details.allowanceId
          ? (usePurchasesStore.getState().byId[existing.id]?.miniBudgetLineId ??
            existing.miniBudgetLineId)
          : null,
    date: details.date,
    periodId: period.id,
    merchant: details.merchant?.trim() ?? existing?.merchant ?? '',
    note: details.note,
    enteredBy: existing?.enteredBy ?? getCurrentUserEmail(),
    splitId: details.splitId !== undefined ? details.splitId : (existing?.splitId ?? null),
    allowanceCoverage: existing?.allowanceCoverage ?? null,
  };
  const financialEdit =
    !existing ||
    existing.amountCents !== input.amountCents ||
    existing.date !== input.date ||
    existing.allowanceId !== input.allowanceId ||
    existing.periodId !== input.periodId;
  if (financialEdit) input.allowanceCoverage = null;
  const plan = getMonthlyPlan();
  plan.periods = (await readFinanceRows('payPeriods')).filter((row) => !row.deleted);
  plan.fundingChanges = await readFinanceRows('allowanceFundingChanges');
  const currentPurchases = (await readFinanceRows('purchases')).filter(
    (row) => row.id !== input.id,
  );
  const next = {
    ...input,
    deleted: false,
    updatedAt: existing?.updatedAt ?? new Date().toISOString(),
    updatedBy: existing?.updatedBy ?? '',
  };
  const funding = resolveAllowanceFunding(
    await readFinanceRows('spendingLimits'),
    [...currentPurchases, next],
    plan,
  );
  const boundary = input.allowanceId ? funding.managedFrom.get(input.allowanceId) : undefined;
  if (financialEdit && boundary && period.startDate >= boundary) {
    const issues = funding.issues.filter((issue) => issue.allowanceId === input.allowanceId);
    if (issues.length) return issues.map((issue) => issue.message).join(' ');
    const coverage = funding.purchases.get(input.id);
    const changeId = plan.fundingChanges.findLast(
      (row) =>
        !row.deleted &&
        row.proposal.entries.some((entry) => entry.allowanceId === input.allowanceId),
    )?.id;
    if (!coverage || !changeId)
      return 'The allowance funding source could not be read. Reopen this paycheck.';
    input.allowanceCoverage = {
      changeId,
      windowId: coverage.coverage[0]?.windowId ?? null,
      coveredCents: coverage.coverage.reduce((sum, part) => sum + part.amountCents, 0),
      directCents: coverage.directCents,
    };
  }
  await saveEntity('purchases', input);
  return null;
}

/**
 * Saves a purchase split into parts: each part is its own purchase sharing a split id, so every
 * allowance's total stays right. Existing parts are reused in order and extra ones removed. One
 * part saves as a normal, unsplit purchase.
 */
export async function saveSplitPurchase({
  ids,
  parts,
  date,
  merchant,
  note,
}: SplitPurchaseDetails): Promise<string | null> {
  return withMiniBudgetAccounting(async () => {
    if (!findPeriodForDate(date, listPeriods()))
      return 'Pick a date inside one of your pay periods.';
    const existingSplitId = ids
      .map((id) => usePurchasesStore.getState().byId[id]?.splitId)
      .find(Boolean);
    const splitId = parts.length > 1 ? (existingSplitId ?? createId()) : null;
    for (const [index, part] of parts.entries()) {
      const problem = await writePurchase({
        id: ids[index],
        ...part,
        miniBudgetLineId: part.miniBudgetLineId ?? null,
        date,
        merchant,
        note,
        splitId,
      });
      if (problem) return problem;
    }
    for (const id of ids.slice(parts.length)) await deletePurchase(id);
    return null;
  });
}

const MERCHANTS_COPIED_KEY = 'budget-buddy.merchants-copied';

/**
 * One time per device: purchases logged before there was a Merchant field kept the store in the
 * note, so copy each note into an empty merchant. Returns how many purchases changed.
 */
export async function copyNotesToMerchants(): Promise<number> {
  if (localStorage.getItem(MERCHANTS_COPIED_KEY)) return 0;
  localStorage.setItem(MERCHANTS_COPIED_KEY, 'yes');
  const { byId, save } = usePurchasesStore.getState();
  const toCopy = Object.values(byId).filter(
    (purchase) => !purchase.deleted && !purchase.merchant.trim() && purchase.note.trim(),
  );
  for (const purchase of toCopy) await save({ ...purchase, merchant: purchase.note.trim() });
  return toCopy.length;
}

export async function removePurchase(id: string): Promise<void> {
  await withMiniBudgetAccounting(() => deletePurchase(id));
}

async function deletePurchase(id: string): Promise<void> {
  const purchase = (await readFinanceRows('purchases')).find((row) => row.id === id);
  if (purchase && !purchase.deleted) await saveEntity('purchases', { ...purchase, deleted: true });
}

/** One row per allowance and period, so both of us editing a limit update the same row. */
const limitId = (allowanceId: string, periodId: string | null) =>
  `limit_${allowanceId}_${periodId ?? 'all'}`;

/**
 * Sets an allowance's limit for every pay period (periodId null) or for just one.
 * A null amount clears it (a cleared one-period limit falls back to the default).
 */
export async function saveSpendingLimit(
  allowanceId: string,
  periodId: string | null,
  amountCents: number | null,
): Promise<void> {
  const store = useSpendingLimitsStore.getState();
  const id = limitId(allowanceId, periodId);
  const existing = store.byId[id];
  if (amountCents === null) {
    if (existing && !existing.deleted) await store.remove(id);
    return;
  }
  await store.save({ id, allowanceId, periodId, amountCents, deleted: false });
}

/**
 * The paycheck that holds a "this month only" amount for a monthly allowance (the first
 * paycheck of the month its allowance period started in), or the paycheck itself for a
 * per-paycheck allowance.
 */
export function limitPeriodIdFor(allowanceId: string, periodId: string): string {
  const plan = getMonthlyPlan();
  if (!plan.monthlyIds.has(allowanceId)) return periodId;
  const funding = resolveAllowanceFunding(
    Object.values(useSpendingLimitsStore.getState().byId),
    plan.purchases ?? [],
    plan,
  );
  const date = plan.periods.find((row) => row.id === periodId)?.startDate;
  const boundary = funding.managedFrom.get(allowanceId);
  if (boundary && date && date >= boundary) {
    const window = funding.windows.find(
      (row) =>
        row.allowanceId === allowanceId &&
        row.startDate <= date &&
        (!row.nextDate || date < row.nextDate),
    );
    return window
      ? (plan.periods
          .filter((row) => row.startDate.slice(0, 7) === window.month)
          .sort((a, b) => a.startDate.localeCompare(b.startDate))[0]?.id ?? periodId)
      : periodId;
  }
  return allowanceMonthStartId(plan.periods, periodId, paycheckFor(plan, allowanceId));
}

/**
 * Changes an allowance's usual amount for this and future paychecks (or months).
 * Paychecks (or months) that already ended keep the old usual amount, so past budgets don't change.
 */
export async function saveDefaultLimit(
  allowanceId: string,
  amountCents: number | null,
  today: PlainDate,
): Promise<void> {
  const limits = useSpendingLimitsStore.getState().byId;
  const current = limits[limitId(allowanceId, null)];
  const oldAmount = current && !current.deleted ? current.amountCents : null;
  if (oldAmount !== null && oldAmount !== amountCents) {
    const periods = listPeriods();
    const plan = getMonthlyPlan();
    const isMonthly = plan.monthlyIds.has(allowanceId);
    const paycheck = paycheckFor(plan, allowanceId);
    const funding = resolveAllowanceFunding(Object.values(limits), plan.purchases ?? [], plan);
    for (const window of funding.windows.filter(
      (row) => row.allowanceId === allowanceId && funding.managedFrom.has(allowanceId),
    )) {
      const target = periods
        .filter((row) => row.startDate.slice(0, 7) === window.month)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))[0]?.id;
      if (!target) continue;
      const own = limits[limitId(allowanceId, target)];
      if (window.nextDate && window.nextDate <= today) {
        if (!own || own.deleted) await saveSpendingLimit(allowanceId, target, window.amountCents);
      } else if (
        window.startDate <= today ||
        (funding.managedFrom.get(allowanceId) ?? '9999-12-31') <= window.startDate
      ) {
        const protectedCents = window.lots.reduce((sum, lot) => sum + lot.usedCents, 0);
        if (amountCents !== null && amountCents < protectedCents)
          throw new Error('The usual amount cannot be below recorded allowance spending.');
        await saveSpendingLimit(allowanceId, target, amountCents);
      }
    }
    // A month's amount is stored on its first paycheck, and stays changeable until the
    // allowance period that starts on the month's chosen paycheck has ended.
    const monthEnded = (firstId: string) => {
      const monthIds = listMonthPeriodIds(periods, firstId);
      const chosenId =
        monthIds.find((_, index) => isChosenPaycheck(monthIds.length, index, paycheck)) ?? firstId;
      return listAllowancePeriodIds(periods, chosenId, paycheck).every(
        (id) => (periods.find((period) => period.id === id)?.endDate ?? '') < today,
      );
    };
    for (const period of periods) {
      if (period.endDate >= today) continue;
      if (
        isMonthly &&
        (listMonthPeriodIds(periods, period.id)[0] !== period.id || !monthEnded(period.id))
      )
        continue;
      const own = limits[limitId(allowanceId, period.id)];
      if (own && !own.deleted) continue;
      await saveSpendingLimit(allowanceId, period.id, oldAmount);
    }
  }
  await saveSpendingLimit(allowanceId, null, amountCents);
}

export interface MovedToAllowance {
  amountCents: number;
  allowanceId: string;
  periodId: string;
}

/**
 * The allowance that money for this category goes to: the first active one tagged with it,
 * or a new allowance named after the category (reusing the category id when it's free).
 */
export async function ensureAllowanceForCategory(categoryId: string): Promise<string> {
  const store = useAllowancesStore.getState();
  const tagged = listVisible(store.byId).filter((allowance) => allowance.categoryId === categoryId);
  const match = tagged.find((allowance) => !allowance.archived) ?? tagged[0];
  if (match) return match.id;
  const category = useCategoriesStore.getState().byId[categoryId];
  const id = store.byId[categoryId] ? createId() : categoryId;
  await store.save({ id, name: category?.name ?? 'Everyday spending', categoryId });
  return id;
}

/**
 * Turns a planned expense in one paycheck (e.g. a date night) into allowance money: its amount
 * is added to that paycheck's share of the allowance you pick (null = a new allowance named after
 * it), and it leaves the bills list. If it was already paid, the payment is logged as spent.
 */
export async function moveToAllowance(
  occurrenceId: string,
  pickedAllowanceId: string | null,
): Promise<MovedToAllowance | null> {
  const occurrencesStore = useBillOccurrencesStore.getState();
  const occurrence = occurrencesStore.byId[occurrenceId];
  if (!occurrence || occurrence.deleted) return null;
  const { periodId } = occurrence;
  const amountCents = occurrence.actualAmountCents ?? occurrence.plannedAmountCents;
  let allowanceId = pickedAllowanceId;
  if (allowanceId === null) {
    allowanceId = createId();
    await useAllowancesStore.getState().save({ id: allowanceId, name: occurrence.name });
  }

  const limits = Object.values(useSpendingLimitsStore.getState().byId);
  const plan = getMonthlyPlan();
  const current = plan.monthlyIds.has(allowanceId)
    ? listMonthLimits(limits, periodId, plan).get(allowanceId)
    : listLimitsForPeriod(limits, periodId).get(allowanceId);
  await saveSpendingLimit(
    allowanceId,
    limitPeriodIdFor(allowanceId, periodId),
    (current ?? 0) + amountCents,
  );
  if (occurrence.isPaid && amountCents > 0) {
    await usePurchasesStore.getState().save({
      id: createId(),
      amountCents,
      allowanceId,
      date: occurrence.paidDate ?? occurrence.dueDate,
      periodId,
      note: occurrence.name,
      enteredBy: getCurrentUserEmail(),
    });
  }
  await occurrencesStore.remove(occurrenceId);

  // A one-off planned expense has nothing left once its only paycheck is moved.
  const others = Object.values(useBillOccurrencesStore.getState().byId).filter(
    (row) => row.itemId === occurrence.itemId && !row.deleted,
  );
  const item = useBillsStore.getState().byId[occurrence.itemId];
  if (item && !item.deleted && item.type === 'plannedExpense' && others.length === 0)
    await useBillsStore.getState().remove(item.id);
  return { amountCents, allowanceId, periodId };
}

/** Saves suggested allowance amounts (allowance → cents) for one paycheck only. */
export async function applyAllowanceTrims(
  periodId: string,
  amounts: ReadonlyMap<string, number>,
): Promise<void> {
  for (const [allowanceId, amountCents] of amounts) {
    await saveSpendingLimit(allowanceId, periodId, amountCents);
  }
}

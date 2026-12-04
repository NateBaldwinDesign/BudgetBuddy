import { createId } from '../../functions/createId';
import type { GuessedBill } from '../../functions/guessSchedulesFromHistory';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import type { EntityInput } from '../schemas';
import { fillBillOccurrences } from './billActions';
import { useBillsStore, useCategoriesStore, useMoneyLocationsStore } from './entityStores';
import { listPeriods } from './listPeriods';
import { ensureAllowanceForCategory, saveSpendingLimit } from './spendingActions';

export interface ImportChoices {
  /** Only the items we chose to import. */
  bills: readonly GuessedBill[];
  limits: readonly { categoryName: string; amountCents: number }[];
  planned: readonly { name: string; categoryName: string; amountCents: number }[];
  locations: readonly { nickname: string; balanceCents: number }[];
  /** Category name from the old sheet → existing category id, or null to create a new one. */
  categoryMatches: Readonly<Record<string, string | null>>;
}

export interface ImportSummary {
  categories: number;
  bills: number;
  planned: number;
  limits: number;
  locations: number;
}

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

const billFields = {
  graceDays: 0,
  endDate: null,
  notes: 'Imported from old sheets',
  active: true,
} as const;

/** Creates any new categories the chosen items need; returns category name → id. */
async function resolveCategories(choices: ImportChoices): Promise<{
  idsByName: Map<string, string>;
  created: number;
}> {
  const used = new Set(
    [...choices.bills, ...choices.limits, ...choices.planned].map((item) => item.categoryName),
  );
  const store = useCategoriesStore.getState();
  const idsByName = new Map<string, string>();
  let created = 0;
  for (const name of used) {
    const existingId = choices.categoryMatches[name];
    if (existingId) {
      idsByName.set(name, existingId);
      continue;
    }
    const saved = await store.save({ id: createId(), name, archived: false });
    idsByName.set(name, saved.id);
    created += 1;
  }
  return { idsByName, created };
}

/** Saves the bills, limits, planned expenses, and balances we chose from old pay-period tabs. */
export async function importFromOldSheets(
  choices: ImportChoices,
  today: PlainDate = todayPlainDate(),
): Promise<ImportSummary> {
  const { idsByName, created } = await resolveCategories(choices);
  const categoryId = (name: string) => idsByName.get(name) ?? '';
  const billsStore = useBillsStore.getState();

  for (const bill of choices.bills) {
    const input: EntityInput<'bills'> = {
      ...billFields,
      id: createId(),
      name: bill.name,
      type: 'bill',
      categoryId: categoryId(bill.categoryName),
      amountKind: bill.amountKind,
      amountCents: bill.amountCents,
      autoPay: bill.autoPay,
      schedule: bill.schedule,
    };
    await billsStore.save(input);
  }
  for (const item of choices.planned) {
    await billsStore.save({
      ...billFields,
      id: createId(),
      name: item.name,
      type: 'plannedExpense',
      categoryId: categoryId(item.categoryName),
      amountKind: 'fixed',
      amountCents: item.amountCents,
      autoPay: false,
      schedule: { kind: 'once', date: today },
    });
  }
  await fillBillOccurrences(listPeriods().filter((period) => period.endDate >= today));

  for (const limit of choices.limits) {
    const allowanceId = await ensureAllowanceForCategory(categoryId(limit.categoryName));
    await saveSpendingLimit(allowanceId, null, limit.amountCents);
  }

  const locationsStore = useMoneyLocationsStore.getState();
  for (const location of choices.locations) {
    const existing = locationsStore
      .list()
      .find(
        (other) => !other.periodId && normalize(other.nickname) === normalize(location.nickname),
      );
    await locationsStore.save(
      existing
        ? { ...existing, balanceCents: location.balanceCents }
        : { id: createId(), nickname: location.nickname, balanceCents: location.balanceCents },
    );
  }

  return {
    categories: created,
    bills: choices.bills.length,
    planned: choices.planned.length,
    limits: choices.limits.length,
    locations: choices.locations.length,
  };
}

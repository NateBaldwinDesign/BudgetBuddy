import { applyDebtPayment, reverseDebtPayment } from '../../functions/applyDebtPayment';
import { paymentsPerYear } from '../../functions/paymentsPerYear';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import type { BillOccurrence, Debt, EntityInput } from '../schemas';
import { fillBillOccurrences, syncFutureOccurrences, type SaveBillOptions } from './billActions';
import { useDebtsStore } from './entityStores';
import { listPeriods } from './listPeriods';

/** Saves a debt and fills in its upcoming payments. */
export async function saveDebt(
  debt: EntityInput<'debts'>,
  { updateFuture }: SaveBillOptions = { updateFuture: true },
  today: PlainDate = todayPlainDate(),
): Promise<Debt> {
  const store = useDebtsStore.getState();
  const previous = store.byId[debt.id];
  const saved = await store.save(debt);
  if (previous && updateFuture) await syncFutureOccurrences(previous, saved, today);
  await fillBillOccurrences(listPeriods().filter((period) => period.endDate >= today));
  return saved;
}

/** Removes a debt and its future unpaid payments; paid ones stay in history. */
export async function removeDebt(id: string, today: PlainDate = todayPlainDate()): Promise<void> {
  const store = useDebtsStore.getState();
  const previous = store.byId[id];
  if (!previous) return;
  await store.remove(id);
  await syncFutureOccurrences(previous, { ...previous, deleted: true }, today);
}

const paidAmount = (occurrence: BillOccurrence | undefined): number | null =>
  occurrence?.isPaid ? (occurrence.actualAmountCents ?? occurrence.plannedAmountCents) : null;

/**
 * After a debt payment is marked paid, un-marked, or its amount corrected, moves the debt's
 * balance to match. The balance can always be corrected by hand on the debt.
 */
export async function updateDebtBalance(
  before: BillOccurrence | undefined,
  after: BillOccurrence,
): Promise<void> {
  if (after.itemKind !== 'debt') return;
  const oldPayment = paidAmount(before);
  const newPayment = paidAmount(after);
  if (oldPayment === newPayment) return;
  const store = useDebtsStore.getState();
  const debt = store.byId[after.itemId];
  if (!debt || debt.deleted) return;
  const perYear = paymentsPerYear(debt.schedule);
  let balance = debt.balanceCents;
  if (oldPayment !== null)
    balance = reverseDebtPayment(balance, debt.aprPercent, oldPayment, perYear);
  if (newPayment !== null)
    balance = applyDebtPayment(balance, debt.aprPercent, newPayment, perYear);
  if (balance !== debt.balanceCents) await store.save({ ...debt, balanceCents: balance });
}

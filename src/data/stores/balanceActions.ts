import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import {
  suggestBalance,
  type BalanceItem,
  type BalanceMove,
  type BalanceSuggestion,
} from '../../functions/suggestBalance';
import { DEFAULT_SETTINGS } from '../sync/createBudgetSpreadsheet';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useDebtsStore,
  useSettingsStore,
} from './entityStores';
import { listPeriods, listVisible } from './listPeriods';

function balancingWindow(): number {
  const value = Number(
    useSettingsStore.getState().byId.balancingWindow?.value ?? DEFAULT_SETTINGS.balancingWindow,
  );
  return Number.isInteger(value) && value >= 0 ? value : 2;
}

/** Bills and debt payments that count toward paycheck bill totals (not planned expenses). */
function listBalanceItems(): BalanceItem[] {
  const bills = useBillsStore.getState().byId;
  const debts = useDebtsStore.getState().byId;
  return listVisible(useBillOccurrencesStore.getState().byId).flatMap((occurrence) => {
    const item =
      occurrence.itemKind === 'debt' ? debts[occurrence.itemId] : bills[occurrence.itemId];
    if (!item || ('type' in item && item.type === 'plannedExpense')) return [];
    return [
      {
        id: occurrence.id,
        name: occurrence.name,
        amountCents: occurrence.actualAmountCents ?? occurrence.plannedAmountCents,
        dueDate: occurrence.dueDate,
        periodId: occurrence.periodId,
        graceDays: item.graceDays,
        isFixed: occurrence.isPaid || occurrence.locked,
      },
    ];
  });
}

/**
 * A suggestion for spreading bills evenly across this paycheck and the next 5, or only the
 * chosen ones among them.
 */
export function suggestBillBalance(
  today: PlainDate = todayPlainDate(),
  periodIds?: ReadonlySet<string>,
): BalanceSuggestion {
  return suggestBalance({
    items: listBalanceItems(),
    periods: listPeriods(),
    today,
    windowSize: balancingWindow(),
    periodIds,
  });
}

/**
 * Moves each chosen bill to its suggested paycheck and locks it so it isn't moved again.
 * Due dates don't change. Bills paid or locked since the suggestion are skipped.
 */
export async function applyBalanceMoves(moves: readonly BalanceMove[]): Promise<void> {
  const store = useBillOccurrencesStore.getState();
  for (const move of moves) {
    const occurrence = useBillOccurrencesStore.getState().byId[move.itemId];
    if (!occurrence || occurrence.deleted || occurrence.isPaid || occurrence.locked) continue;
    if (occurrence.periodId !== move.fromPeriodId) continue;
    await store.save({ ...occurrence, periodId: move.toPeriodId, locked: true });
  }
}

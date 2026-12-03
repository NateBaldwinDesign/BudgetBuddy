import { useShallow } from 'zustand/react/shallow';
import type { Debt } from '../schemas';
import { useBillOccurrencesStore, useDebtsStore } from './entityStores';

/** Our debts that haven't been removed, by name. */
export function useDebts(): Debt[] {
  return useDebtsStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((debt) => !debt.deleted)
        .sort((a, b) => a.name.localeCompare(b.name)),
    ),
  );
}

/** Total paid so far toward each debt, by debt id. */
export function usePaidByDebt(): Record<string, number> {
  return useBillOccurrencesStore(
    useShallow((state) => {
      const paid: Record<string, number> = {};
      for (const occurrence of Object.values(state.byId)) {
        if (occurrence.itemKind !== 'debt' || !occurrence.isPaid || occurrence.deleted) continue;
        paid[occurrence.itemId] =
          (paid[occurrence.itemId] ?? 0) +
          (occurrence.actualAmountCents ?? occurrence.plannedAmountCents);
      }
      return paid;
    }),
  );
}

import { useMemo } from 'react';
import { useBillsStore, useDebtsStore } from './entityStores';

/** Ids of bills and debts set to auto-pay. */
export function useAutoPayItemIds(): Set<string> {
  const billsById = useBillsStore((state) => state.byId);
  const debtsById = useDebtsStore((state) => state.byId);
  return useMemo(() => {
    const items = [...Object.values(billsById), ...Object.values(debtsById)];
    return new Set(items.filter((item) => item.autoPay && !item.deleted).map((item) => item.id));
  }, [billsById, debtsById]);
}

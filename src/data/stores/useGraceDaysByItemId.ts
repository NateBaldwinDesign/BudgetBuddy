import { useMemo } from 'react';
import { useBillsStore, useDebtsStore } from './entityStores';

/** Grace days for every bill and debt, by id, so we know how late a payment really is. */
export function useGraceDaysByItemId(): Record<string, number> {
  const billsById = useBillsStore((state) => state.byId);
  const debtsById = useDebtsStore((state) => state.byId);
  return useMemo(() => {
    const graceDays: Record<string, number> = {};
    for (const item of [...Object.values(billsById), ...Object.values(debtsById)]) {
      graceDays[item.id] = item.graceDays;
    }
    return graceDays;
  }, [billsById, debtsById]);
}

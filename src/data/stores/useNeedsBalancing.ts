import { useMemo } from 'react';
import { needsBalancingSoon } from '../../functions/needsBalancingSoon';
import type { PlainDate } from '../../functions/plainDate';
import { suggestBillBalance } from './balanceActions';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useDebtsStore,
  usePayPeriodsStore,
  useSettingsStore,
} from './entityStores';

/** Whether a paycheck coming up soon could be evened out. Updates as bills and settings change. */
export function useNeedsBalancing(today: PlainDate): boolean {
  const occurrencesById = useBillOccurrencesStore((state) => state.byId);
  const billsById = useBillsStore((state) => state.byId);
  const debtsById = useDebtsStore((state) => state.byId);
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const settingsById = useSettingsStore((state) => state.byId);
  return useMemo(
    () => needsBalancingSoon(suggestBillBalance(today)),
    // suggestBillBalance reads these stores directly; listing them recomputes when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, occurrencesById, billsById, debtsById, periodsById, settingsById],
  );
}

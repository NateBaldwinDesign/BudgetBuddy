import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { checkBank, type BankCheck } from '../../functions/checkBank';
import { useMoneyLocationsStore, useOccurrencesForPeriod } from './entityStores';
import { useLimitSummaries } from './useLimitSummaries';

/** What's in the bank compared with what one pay period still needs, or null if not set up. */
export function useBankCheck(periodId: string): BankCheck | null {
  const locations = useMoneyLocationsStore(useShallow((state) => Object.values(state.byId)));
  const occurrences = useOccurrencesForPeriod(periodId);
  const limitSummaries = useLimitSummaries(periodId);
  return useMemo(
    () =>
      checkBank({
        locations,
        occurrences,
        limits: limitSummaries.map(({ summary }) => summary),
      }),
    [locations, occurrences, limitSummaries],
  );
}

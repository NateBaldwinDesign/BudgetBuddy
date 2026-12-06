import { usePayPeriodsStore } from './entityStores';

/**
 * Saves a paycheck's balance correction: above zero when we have more than expected, below
 * when less. Null or zero removes it.
 */
export async function saveBalanceCorrection(periodId: string, cents: number | null): Promise<void> {
  const period = usePayPeriodsStore.getState().byId[periodId];
  if (!period || period.deleted) return;
  await usePayPeriodsStore.getState().save({ ...period, balanceCorrectionCents: cents || null });
}

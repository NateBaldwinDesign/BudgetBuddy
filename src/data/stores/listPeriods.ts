import type { PayPeriod } from '../schemas';
import { usePayPeriodsStore } from './entityStores';

/** Rows that haven't been deleted. */
export const listVisible = <Row extends { deleted: boolean }>(byId: Record<string, Row>): Row[] =>
  Object.values(byId).filter((row) => !row.deleted);

/** All pay periods, oldest first. */
export const listPeriods = (): PayPeriod[] =>
  listVisible(usePayPeriodsStore.getState().byId).sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );

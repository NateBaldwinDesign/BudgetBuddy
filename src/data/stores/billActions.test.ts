import { beforeEach, describe, expect, it } from 'vitest';
import type { EntityInput } from '../schemas';
import { removeBill, saveBill } from './billActions';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  usePayPeriodsStore,
  useSettingsStore,
} from './entityStores';
import { fillUpcoming, movePaycheck } from './payPeriodActions';

const TODAY = '2026-12-05';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const internet: EntityInput<'bills'> = {
  id: 'net',
  name: 'Internet',
  type: 'bill',
  categoryId: 'cat-internet',
  amountKind: 'fixed',
  amountCents: 7500,
  autoPay: true,
  graceDays: 5,
  schedule: { kind: 'monthlyOnDay', day: 10 },
  endDate: null,
  notes: '',
  active: true,
};
const occurrences = () =>
  useBillOccurrencesStore
    .getState()
    .list()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

beforeEach(async () => {
  usePayPeriodsStore.setState({ byId: {} });
  useIncomeEntriesStore.setState({ byId: {} });
  useIncomeSourcesStore.setState({ byId: {} });
  useBillsStore.setState({ byId: {} });
  useBillOccurrencesStore.setState({ byId: {} });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming(TODAY);
});

describe('saveBill', () => {
  it('fills in a monthly bill for every upcoming month, in the right pay period', async () => {
    await saveBill(internet, undefined, TODAY);
    expect(occurrences()).toHaveLength(7);
    expect(occurrences()[0]).toMatchObject({
      id: 'net_2026-12-10',
      periodId: 'pay-2026-12-04',
      plannedAmountCents: 7500,
      isPaid: false,
    });
    await fillUpcoming(TODAY);
    expect(occurrences()).toHaveLength(7);
  });

  it('moves future unpaid bills to a new schedule when asked, keeping paid ones', async () => {
    await saveBill(internet, undefined, TODAY);
    const first = useBillOccurrencesStore.getState().byId['net_2026-12-10'];
    if (first) await useBillOccurrencesStore.getState().save({ ...first, isPaid: true });
    await saveBill(
      { ...internet, schedule: { kind: 'monthlyOnDay', day: 20 } },
      { updateFuture: true },
      TODAY,
    );
    const dates = occurrences().map((occurrence) => occurrence.dueDate);
    expect(dates.slice(0, 3)).toEqual(['2026-12-10', '2026-12-20', '2027-01-20']);
    expect(dates).not.toContain('2027-01-10');
  });

  it('leaves already-planned bills alone when asked not to update them', async () => {
    await saveBill(internet, undefined, TODAY);
    await saveBill({ ...internet, amountCents: 9000 }, { updateFuture: false }, TODAY);
    expect(occurrences().every((occurrence) => occurrence.plannedAmountCents === 7500)).toBe(true);
  });
});

describe('removeBill', () => {
  it('removes future unpaid bills but keeps paid ones', async () => {
    await saveBill(internet, undefined, TODAY);
    const first = useBillOccurrencesStore.getState().byId['net_2026-12-10'];
    if (first) await useBillOccurrencesStore.getState().save({ ...first, isPaid: true });
    await removeBill('net', TODAY);
    expect(occurrences().map((occurrence) => occurrence.id)).toEqual(['net_2026-12-10']);
    await fillUpcoming(TODAY);
    expect(occurrences()).toHaveLength(1);
  });
});

describe('moving a payday', () => {
  it('re-files a bill into the pay period that now contains its due date', async () => {
    await saveBill({ ...internet, schedule: { kind: 'monthlyOnDay', day: 17 } }, undefined, TODAY);
    expect(occurrences()[0]?.periodId).toBe('pay-2026-12-04');
    expect(await movePaycheck('pay-2026-12-18', '2026-12-17')).toBeNull();
    expect(occurrences()[0]?.periodId).toBe('pay-2026-12-18');
  });
});

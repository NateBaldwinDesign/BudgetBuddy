import { beforeEach, describe, expect, it } from 'vitest';
import type { EntityInput } from '../schemas';
import { removeDebt, saveDebt } from './debtActions';
import {
  useBillOccurrencesStore,
  useDebtsStore,
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  usePayPeriodsStore,
  useSettingsStore,
} from './entityStores';
import {
  applyAutoPay,
  markOccurrencePaid,
  markOccurrenceUnpaid,
  saveOccurrenceDetails,
} from './occurrenceActions';
import { fillUpcoming } from './payPeriodActions';

const TODAY = '2026-12-05';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
// $10,000 at 12% paid monthly: $100 interest a month.
const car: EntityInput<'debts'> = {
  id: 'car',
  name: 'Car loan',
  categoryId: 'cat-car',
  amountKind: 'fixed',
  autoPay: false,
  graceDays: 0,
  schedule: { kind: 'monthlyOnDay', day: 10 },
  endDate: null,
  notes: '',
  active: true,
  balanceCents: 1_000_000,
  aprPercent: 12,
  minimumPaymentCents: 30_000,
  plannedPaymentCents: 50_000,
};
const balance = () => useDebtsStore.getState().byId.car?.balanceCents;
const payments = () =>
  useBillOccurrencesStore
    .getState()
    .list()
    .filter((row) => row.itemId === 'car')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  usePayPeriodsStore.setState({ byId: {} });
  useIncomeEntriesStore.setState({ byId: {} });
  useIncomeSourcesStore.setState({ byId: {} });
  useDebtsStore.setState({ byId: {} });
  useBillOccurrencesStore.setState({ byId: {} });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming(TODAY);
  await saveDebt(car, undefined, TODAY);
});

describe('saveDebt / removeDebt', () => {
  it('fills in the planned payment for each upcoming due date', () => {
    expect(payments()[0]).toEqual(
      expect.objectContaining({
        id: 'car_2026-12-10',
        itemKind: 'debt',
        name: 'Car loan',
        plannedAmountCents: 50_000,
        periodId: 'pay-2026-12-04',
      }),
    );
  });

  it('removes future unpaid payments but keeps paid ones', async () => {
    await markOccurrencePaid('car_2026-12-10', {}, TODAY);
    await removeDebt('car', TODAY);
    expect(payments().map((row) => row.id)).toEqual(['car_2026-12-10']);
  });
});

describe('debt balance', () => {
  it('drops by the payment minus estimated interest when paid, and comes back when un-marked', async () => {
    await markOccurrencePaid('car_2026-12-10', {}, TODAY);
    expect(balance()).toBe(960_000);
    await markOccurrenceUnpaid('car_2026-12-10');
    expect(balance()).toBe(1_000_000);
  });

  it('uses the actual amount, and follows a corrected amount', async () => {
    await markOccurrencePaid('car_2026-12-10', { actualAmountCents: 60_000 }, TODAY);
    expect(balance()).toBe(950_000);
    await saveOccurrenceDetails(
      'car_2026-12-10',
      {
        isPaid: true,
        actualAmountCents: 50_000,
        paidDate: TODAY,
        dueDate: '2026-12-10',
        notes: '',
        plannedPayoff: false,
      },
      TODAY,
    );
    expect(balance()).toBe(960_000);
  });

  it('drops when auto-pay marks a payment paid', async () => {
    await saveDebt({ ...car, autoPay: true }, { updateFuture: false }, TODAY);
    await applyAutoPay('2026-12-10');
    expect(balance()).toBe(960_000);
  });
});

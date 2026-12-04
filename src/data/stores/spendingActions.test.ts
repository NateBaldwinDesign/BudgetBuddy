import { beforeEach, describe, expect, it } from 'vitest';
import {
  usePayPeriodsStore,
  usePurchasesStore,
  useSettingsStore,
  useSpendingLimitsStore,
} from './entityStores';
import { fillUpcoming } from './payPeriodActions';
import {
  removePurchase,
  saveDefaultLimit,
  savePurchase,
  saveSpendingLimit,
} from './spendingActions';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const purchases = () => Object.values(usePurchasesStore.getState().byId);
const limit = (id: string) => useSpendingLimitsStore.getState().byId[id];

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  usePayPeriodsStore.setState({ byId: {} });
  usePurchasesStore.setState({ byId: {} });
  useSpendingLimitsStore.setState({ byId: {} });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming('2026-12-12');
});

describe('savePurchase', () => {
  it('logs a purchase in the pay period for its date, noting who entered it', async () => {
    const problem = await savePurchase({
      amountCents: 4250,
      categoryId: 'food',
      date: '2026-12-20',
      note: 'Costco',
    });
    expect(problem).toBeNull();
    expect(purchases()).toEqual([
      expect.objectContaining({
        amountCents: 4250,
        periodId: 'pay-2026-12-18',
        enteredBy: 'kate@example.com',
        note: 'Costco',
      }),
    ]);
  });

  it('moves an edited purchase to the period of its new date, keeping who entered it', async () => {
    await savePurchase({ amountCents: 100, categoryId: 'gas', date: '2026-12-05', note: '' });
    const [saved] = purchases();
    localStorage.setItem('budget-buddy.user-email', 'nate@example.com');
    await savePurchase({
      id: saved?.id,
      amountCents: 100,
      categoryId: 'gas',
      date: '2027-01-02',
      note: '',
    });
    expect(purchases()).toEqual([
      expect.objectContaining({ periodId: 'pay-2027-01-01', enteredBy: 'kate@example.com' }),
    ]);
  });

  it('refuses a date outside every pay period', async () => {
    expect(
      await savePurchase({ amountCents: 100, categoryId: 'gas', date: '2020-01-01', note: '' }),
    ).toBe('Pick a date inside one of your pay periods.');
    expect(purchases()).toEqual([]);
  });

  it('removes a purchase', async () => {
    await savePurchase({ amountCents: 100, categoryId: 'gas', date: '2026-12-05', note: '' });
    const [saved] = purchases();
    await removePurchase(saved?.id ?? '');
    expect(purchases()[0]?.deleted).toBe(true);
  });
});

describe('saveSpendingLimit', () => {
  it('saves one default limit per category and updates it in place', async () => {
    await saveSpendingLimit('food', null, 40000);
    await saveSpendingLimit('food', null, 45000);
    expect(limit('limit_food_all')).toMatchObject({ amountCents: 45000, periodId: null });
    expect(Object.keys(useSpendingLimitsStore.getState().byId)).toHaveLength(1);
  });

  it('saves a one-period override separately and removes it when cleared', async () => {
    await saveSpendingLimit('food', 'pay-2026-12-18', 60000);
    expect(limit('limit_food_pay-2026-12-18')).toMatchObject({ periodId: 'pay-2026-12-18' });
    await saveSpendingLimit('food', 'pay-2026-12-18', null);
    expect(limit('limit_food_pay-2026-12-18')?.deleted).toBe(true);
  });

  it('brings back a cleared limit when set again', async () => {
    await saveSpendingLimit('gas', null, 100);
    await saveSpendingLimit('gas', null, null);
    await saveSpendingLimit('gas', null, 200);
    expect(limit('limit_gas_all')).toMatchObject({ amountCents: 200, deleted: false });
  });
});

describe('saveDefaultLimit', () => {
  const today = '2026-12-20';
  const ended = 'limit_food_pay-2026-12-04';

  it('changes the usual amount without changing paychecks that already ended', async () => {
    await saveSpendingLimit('food', null, 40000);
    await saveDefaultLimit('food', 45000, today);
    expect(limit('limit_food_all')).toMatchObject({ amountCents: 45000 });
    expect(limit(ended)).toMatchObject({ amountCents: 40000, periodId: 'pay-2026-12-04' });
    expect(limit('limit_food_pay-2026-12-18')).toBeUndefined();
  });

  it('keeps an ended paycheck’s own amount as it was', async () => {
    await saveSpendingLimit('food', null, 40000);
    await saveSpendingLimit('food', 'pay-2026-12-04', 30000);
    await saveDefaultLimit('food', 45000, today);
    expect(limit(ended)).toMatchObject({ amountCents: 30000 });
  });

  it('keeps ended paychecks as they were when the usual amount is cleared', async () => {
    await saveSpendingLimit('food', null, 40000);
    await saveDefaultLimit('food', null, today);
    expect(limit('limit_food_all')?.deleted).toBe(true);
    expect(limit(ended)).toMatchObject({ amountCents: 40000 });
  });

  it('sets a first usual amount without touching ended paychecks', async () => {
    await saveDefaultLimit('food', 40000, today);
    expect(limit('limit_food_all')).toMatchObject({ amountCents: 40000 });
    expect(limit(ended)).toBeUndefined();
  });
});

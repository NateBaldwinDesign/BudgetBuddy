import { beforeEach, describe, expect, it } from 'vitest';
import type { BillOccurrence } from '../schemas';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useCategoriesStore,
  useBillsStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSettingsStore,
  useSpendingLimitsStore,
} from './entityStores';
import { fillUpcoming } from './payPeriodActions';
import {
  applyAllowanceTrims,
  copyNotesToMerchants,
  moveToAllowance,
  removePurchase,
  saveDefaultLimit,
  savePurchase,
  saveSpendingLimit,
  saveSplitPurchase,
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
  it('saves where it was, and keeps a mini budget line when edited', async () => {
    await savePurchase({
      amountCents: 4250,
      allowanceId: 'food',
      date: '2026-12-20',
      merchant: ' Maverik ',
      note: '',
    });
    const [saved] = purchases();
    expect(saved).toEqual(expect.objectContaining({ merchant: 'Maverik' }));
    if (!saved) return;
    usePurchasesStore.setState({
      byId: { [saved.id]: { ...saved, miniBudgetLineId: 'ava' } },
    });
    await savePurchase({
      id: saved.id,
      amountCents: 5000,
      allowanceId: 'food',
      date: '2026-12-20',
      merchant: 'Maverik',
      note: '',
    });
    expect(purchases()).toEqual([
      expect.objectContaining({ amountCents: 5000, miniBudgetLineId: 'ava' }),
    ]);
  });

  it('saves the mini budget line, and clears it when moved to another allowance', async () => {
    await savePurchase({
      amountCents: 2500,
      allowanceId: 'xmas',
      miniBudgetLineId: 'ava',
      date: '2026-12-20',
      note: '',
    });
    const [saved] = purchases();
    expect(saved?.miniBudgetLineId).toBe('ava');
    await savePurchase({
      id: saved?.id,
      amountCents: 2500,
      allowanceId: 'food',
      date: '2026-12-20',
      note: '',
    });
    expect(purchases()[0]?.miniBudgetLineId).toBeNull();
  });

  it('logs a purchase in the pay period for its date, noting who entered it', async () => {
    const problem = await savePurchase({
      amountCents: 4250,
      allowanceId: 'food',
      date: '2026-12-20',
      note: 'Costco',
    });
    expect(problem).toBeNull();
    expect(purchases()).toEqual([
      expect.objectContaining({
        amountCents: 4250,
        periodId: 'pay-2026-12-18',
        enteredBy: 'kate@example.com',
        miniBudgetLineId: null,
        note: 'Costco',
      }),
    ]);
  });

  it('moves an edited purchase to the period of its new date, keeping who entered it', async () => {
    await savePurchase({ amountCents: 100, allowanceId: 'gas', date: '2026-12-05', note: '' });
    const [saved] = purchases();
    localStorage.setItem('budget-buddy.user-email', 'nate@example.com');
    await savePurchase({
      id: saved?.id,
      amountCents: 100,
      allowanceId: 'gas',
      date: '2027-01-02',
      note: '',
    });
    expect(purchases()).toEqual([
      expect.objectContaining({ periodId: 'pay-2027-01-01', enteredBy: 'kate@example.com' }),
    ]);
  });

  it('refuses a date outside every pay period', async () => {
    expect(
      await savePurchase({ amountCents: 100, allowanceId: 'gas', date: '2020-01-01', note: '' }),
    ).toBe('Pick a date inside one of your pay periods.');
    expect(purchases()).toEqual([]);
  });

  it('removes a purchase', async () => {
    await savePurchase({ amountCents: 100, allowanceId: 'gas', date: '2026-12-05', note: '' });
    const [saved] = purchases();
    await removePurchase(saved?.id ?? '');
    expect(purchases()[0]?.deleted).toBe(true);
  });
});

describe('saveSplitPurchase', () => {
  const shared = { date: '2026-12-10', merchant: 'Target', note: '' };

  it('saves each part as its own purchase sharing one split id', async () => {
    await saveSplitPurchase({
      ...shared,
      ids: [],
      parts: [
        { amountCents: 6000, allowanceId: 'food' },
        { amountCents: 4000, allowanceId: 'mini', miniBudgetLineId: 'line-1' },
      ],
    });
    const saved = purchases();
    expect(saved).toHaveLength(2);
    expect(saved[0]?.splitId).toBeTruthy();
    expect(saved[1]?.splitId).toBe(saved[0]?.splitId);
    expect(
      saved.map(({ amountCents, allowanceId, miniBudgetLineId, merchant, periodId }) => ({
        amountCents,
        allowanceId,
        miniBudgetLineId,
        merchant,
        periodId,
      })),
    ).toEqual([
      {
        amountCents: 6000,
        allowanceId: 'food',
        miniBudgetLineId: null,
        merchant: 'Target',
        periodId: 'pay-2026-12-04',
      },
      {
        amountCents: 4000,
        allowanceId: 'mini',
        miniBudgetLineId: 'line-1',
        merchant: 'Target',
        periodId: 'pay-2026-12-04',
      },
    ]);
  });

  it('rewrites the parts when edited, removing extra ones, and unsplits a single part', async () => {
    await saveSplitPurchase({
      ...shared,
      ids: [],
      parts: [
        { amountCents: 5000, allowanceId: 'food' },
        { amountCents: 3000, allowanceId: 'gas' },
        { amountCents: 2000, allowanceId: null },
      ],
    });
    const ids = purchases().map((purchase) => purchase.id);
    await saveSplitPurchase({
      ...shared,
      ids,
      parts: [{ amountCents: 10000, allowanceId: 'food' }],
    });
    const visible = purchases().filter((purchase) => !purchase.deleted);
    expect(visible).toEqual([
      expect.objectContaining({
        id: ids[0],
        amountCents: 10000,
        allowanceId: 'food',
        splitId: null,
      }),
    ]);
  });

  it('refuses a date outside every pay period', async () => {
    expect(await saveSplitPurchase({ ...shared, date: '2020-01-01', ids: [], parts: [] })).toMatch(
      /pay periods/,
    );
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

  it('keeps the current month’s amount changing for a monthly allowance', async () => {
    useAllowancesStore.setState({
      byId: {
        food: {
          ...meta,
          id: 'food',
          name: 'Groceries',
          categoryId: null,
          flexible: false,
          frequency: 'month',
          monthPaycheck: 'split',
          kind: 'regular',
          startDate: null,
          endDate: null,
          otherMoneyCents: 0,
          splitMode: 'dollars',
          archived: false,
        },
      },
    });
    await saveSpendingLimit('food', null, 40000);
    await saveDefaultLimit('food', 45000, today);
    expect(limit(ended)).toBeUndefined();
    useAllowancesStore.setState({ byId: {} });
  });

  it('keeps a 2nd-paycheck allowance changing until the next month’s 2nd paycheck', async () => {
    useAllowancesStore.setState({
      byId: {
        food: {
          ...meta,
          id: 'food',
          name: 'Groceries',
          categoryId: null,
          flexible: false,
          frequency: 'month',
          monthPaycheck: 'second',
          kind: 'regular',
          startDate: null,
          endDate: null,
          otherMoneyCents: 0,
          splitMode: 'dollars',
          archived: false,
        },
      },
    });
    await saveSpendingLimit('food', null, 40000);
    await saveDefaultLimit('food', 45000, '2027-01-05');
    expect(limit(ended)).toBeUndefined();
    await saveDefaultLimit('food', 50000, '2027-01-20');
    expect(limit(ended)).toMatchObject({ amountCents: 45000 });
    useAllowancesStore.setState({ byId: {} });
  });

  it('sets a first usual amount without touching ended paychecks', async () => {
    await saveDefaultLimit('food', 40000, today);
    expect(limit('limit_food_all')).toMatchObject({ amountCents: 40000 });
    expect(limit(ended)).toBeUndefined();
  });
});

describe('moveToAllowance', () => {
  const planned = (extra: Partial<BillOccurrence> = {}): BillOccurrence => ({
    ...meta,
    id: 'occ-date',
    itemId: 'date',
    itemKind: 'bill',
    name: 'Mom & Dad date',
    categoryId: 'fun',
    dueDate: '2026-12-04',
    originalDueDate: '2026-12-04',
    periodId: 'pay-2026-12-04',
    plannedAmountCents: 20000,
    actualAmountCents: null,
    isPaid: false,
    paidDate: null,
    paidBy: null,
    locked: false,
    plannedPayoff: false,
    notes: '',
    ...extra,
  });
  const dateNight = {
    ...meta,
    id: 'date',
    name: 'Mom & Dad date',
    type: 'plannedExpense' as const,
    categoryId: 'fun',
    amountKind: 'fixed' as const,
    amountCents: 20000,
    autoPay: false,
    graceDays: 0,
    schedule: { kind: 'once' as const, date: '2026-12-04' },
    endDate: null,
    notes: '',
    active: true,
    paymentUrl: '',
  };

  const funMoney = {
    ...meta,
    id: 'fun',
    name: 'Fun money',
    categoryId: 'fun',
    flexible: true,
    frequency: 'paycheck' as const,
    monthPaycheck: 'split' as const,
    archived: false,
    kind: 'regular' as const,
    startDate: null,
    endDate: null,
    otherMoneyCents: 0,
    splitMode: 'dollars' as const,
  };

  beforeEach(() => {
    useBillsStore.setState({ byId: { date: dateNight } });
    useBillOccurrencesStore.setState({ byId: { 'occ-date': planned() } });
    useAllowancesStore.setState({ byId: { fun: funMoney } });
    useCategoriesStore.setState({
      byId: { fun: { ...meta, id: 'fun', name: 'Entertainment', archived: false } },
    });
  });

  it('adds the amount to that paycheck’s allowance and takes it out of bills', async () => {
    await saveSpendingLimit('fun', null, 5000);
    const result = await moveToAllowance('occ-date', 'fun');
    expect(result).toEqual({ amountCents: 20000, allowanceId: 'fun', periodId: 'pay-2026-12-04' });
    expect(limit('limit_fun_pay-2026-12-04')?.amountCents).toBe(25000);
    expect(limit('limit_fun_all')?.amountCents).toBe(5000);
    expect(useBillOccurrencesStore.getState().byId['occ-date']?.deleted).toBe(true);
    expect(useBillsStore.getState().byId.date?.deleted).toBe(true);
    expect(purchases()).toEqual([]);
  });

  it('adds to the whole month for a monthly allowance', async () => {
    useAllowancesStore.setState({ byId: { fun: { ...funMoney, frequency: 'month' } } });
    useBillOccurrencesStore.setState({
      byId: { 'occ-date': planned({ periodId: 'pay-2026-12-18', dueDate: '2026-12-20' }) },
    });
    await saveSpendingLimit('fun', null, 5000);
    await moveToAllowance('occ-date', 'fun');
    expect(limit('limit_fun_pay-2026-12-04')?.amountCents).toBe(25000);
    expect(limit('limit_fun_pay-2026-12-18')).toBeUndefined();
  });

  it('logs a paid item as money already spent from the allowance', async () => {
    useBillOccurrencesStore.setState({
      byId: {
        'occ-date': planned({ isPaid: true, paidDate: '2026-12-06', actualAmountCents: 18000 }),
      },
    });
    await moveToAllowance('occ-date', 'fun');
    expect(limit('limit_fun_pay-2026-12-04')?.amountCents).toBe(18000);
    expect(purchases()).toEqual([
      expect.objectContaining({
        amountCents: 18000,
        allowanceId: 'fun',
        periodId: 'pay-2026-12-04',
        note: 'Mom & Dad date',
      }),
    ]);
  });

  it('keeps an item that still has other paychecks', async () => {
    useBillOccurrencesStore.setState({
      byId: {
        'occ-date': planned(),
        'occ-date-2': planned({ id: 'occ-date-2', periodId: 'pay-2026-12-18' }),
      },
    });
    await moveToAllowance('occ-date', 'fun');
    expect(useBillsStore.getState().byId.date?.deleted).toBe(false);
  });

  it('adds to whichever allowance you pick', async () => {
    useAllowancesStore.setState({
      byId: { fun: funMoney, dates: { ...funMoney, id: 'dates', name: 'Date nights' } },
    });
    expect(await moveToAllowance('occ-date', 'dates')).toMatchObject({ allowanceId: 'dates' });
    expect(limit('limit_dates_pay-2026-12-04')?.amountCents).toBe(20000);
  });

  it('makes a new allowance named after the item when you pick a new one', async () => {
    useAllowancesStore.setState({ byId: {} });
    const result = await moveToAllowance('occ-date', null);
    expect(useAllowancesStore.getState().byId[result?.allowanceId ?? '']).toMatchObject({
      name: 'Mom & Dad date',
      categoryId: null,
    });
  });
});

describe('applyAllowanceTrims', () => {
  it('saves the trimmed amounts for just that paycheck', async () => {
    await saveSpendingLimit('fun', null, 20000);
    await applyAllowanceTrims('pay-2026-12-04', new Map([['fun', 5000]]));
    expect(limit('limit_fun_pay-2026-12-04')?.amountCents).toBe(5000);
    expect(limit('limit_fun_all')?.amountCents).toBe(20000);
  });
});

describe('copyNotesToMerchants', () => {
  const purchase = (id: string, note: string, merchant: string, deleted = false) => ({
    ...meta,
    id,
    note,
    merchant,
    deleted,
    amountCents: 100,
    allowanceId: null,
    date: '2026-12-20',
    periodId: 'pay-2026-12-18',
    enteredBy: '',
    miniBudgetLineId: null,
    splitId: null,
  });

  it('copies each note into an empty merchant, once per device', async () => {
    localStorage.removeItem('budget-buddy.merchants-copied');
    usePurchasesStore.setState({
      byId: {
        a: purchase('a', ' Costco ', ''),
        b: purchase('b', 'Fill up', 'Maverik'),
        c: purchase('c', '', ''),
        d: purchase('d', 'Gone', '', true),
      },
    });
    expect(await copyNotesToMerchants()).toBe(1);
    const byId = usePurchasesStore.getState().byId;
    expect(byId.a).toEqual(expect.objectContaining({ merchant: 'Costco', note: ' Costco ' }));
    expect(byId.b?.merchant).toBe('Maverik');
    expect(byId.c?.merchant).toBe('');
    expect(byId.d?.merchant).toBe('');

    usePurchasesStore.setState({ byId: { e: purchase('e', 'Target', '') } });
    expect(await copyNotesToMerchants()).toBe(0);
    expect(usePurchasesStore.getState().byId.e?.merchant).toBe('');
  });
});

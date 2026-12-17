import { beforeEach, describe, expect, it } from 'vitest';
import { getCarryovers, saveCarryoverCorrection } from './carryoverActions';
import { calculateLeftover, decideLeftover, listPeriodsNeedingDecision } from './leftoverActions';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  useMiniBudgetFundingStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
  useSettingsStore,
  useAllowancesStore,
  useSpendingLimitsStore,
} from './entityStores';
import { addOneOffIncome, fillUpcoming } from './payPeriodActions';
import { saveBill } from './billActions';
import { savePurchase } from './spendingActions';
import { markGoalSaved, removeSavingsGoal, saveSavingsGoal } from './savingsActions';
import { createMiniBudget, setPaycheckFunding } from './miniBudgetActions';

const FIRST = 'pay-2026-12-04';
const SECOND = 'pay-2026-12-18';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const income = () =>
  Object.values(useIncomeEntriesStore.getState().byId).filter((entry) => !entry.deleted);

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  usePayPeriodsStore.setState({ byId: {} });
  useIncomeEntriesStore.setState({ byId: {} });
  useIncomeSourcesStore.setState({ byId: {} });
  useBillsStore.setState({ byId: {} });
  useBillOccurrencesStore.setState({ byId: {} });
  usePurchasesStore.setState({ byId: {} });
  useSavingsGoalsStore.setState({ byId: {} });
  useSavingsActivityStore.setState({ byId: {} });
  useSavingsPlansStore.setState({ byId: {} });
  useMiniBudgetFundingStore.setState({ byId: {} });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming('2026-12-05');
  await addOneOffIncome({
    name: 'Paycheck',
    source: 'paycheck',
    date: '2026-12-04',
    amountCents: 300000,
    notes: '',
  });
  await saveBill(
    {
      id: 'rent',
      name: 'Rent',
      type: 'bill',
      categoryId: 'cat-misc',
      amountKind: 'fixed',
      amountCents: 200000,
      autoPay: false,
      graceDays: 0,
      schedule: { kind: 'once', date: '2026-12-10' },
      endDate: null,
      notes: '',
      active: true,
    },
    undefined,
    '2026-12-05',
  );
  await savePurchase({
    amountCents: 40000,
    allowanceId: 'cat-groceries',
    date: '2026-12-06',
    note: '',
  });
});

describe('calculateLeftover', () => {
  it('is money in minus bills and what we spent', () => {
    expect(calculateLeftover(FIRST)).toBe(300000 - 200000 - 40000);
  });

  it('adds what the paycheck carried in', async () => {
    await saveCarryoverCorrection(FIRST, 2500);
    expect(calculateLeftover(FIRST)).toBe(300000 - 200000 - 40000 + 2500);
  });
});

describe('savings goals in the leftover', () => {
  const addGoal = () =>
    saveSavingsGoal({
      name: 'Trip',
      balanceCents: 0,
      targetCents: null,
      targetDate: null,
      regularAmountCents: 10000,
    });

  it('a finished paycheck counts only what was really saved', async () => {
    const id = await addGoal();
    expect(calculateLeftover(FIRST)).toBe(60000);
    await markGoalSaved({ goalId: id, periodId: FIRST, amountCents: 12000, date: '2026-12-05' });
    expect(calculateLeftover(FIRST)).toBe(48000);
  });

  it('a paycheck still going counts the planned amount', async () => {
    await addGoal();
    expect(getCarryovers('2026-12-10')[SECOND]?.calculatedCents).toBe(50000);
  });
});

describe('mini budgets in the leftover', () => {
  it('does not close a paycheck using unconfirmed monthly reserve history', async () => {
    await usePayPeriodsStore.getState().save({
      id: 'before',
      startDate: '2026-11-20',
      endDate: '2026-12-03',
      leftoverChoice: 'left',
    });
    await useAllowancesStore.getState().save({
      id: 'monthly',
      name: 'Everyday',
      frequency: 'month',
      monthPaycheck: 'second',
    });
    await useSpendingLimitsStore.getState().save({
      id: 'monthly-limit',
      allowanceId: 'monthly',
      amountCents: 10000,
    });
    await savePurchase({
      amountCents: 5000,
      allowanceId: 'monthly',
      date: '2026-12-06',
      note: '',
    });
    useSettingsStore.setState({ byId: {} });
    await expect(decideLeftover(FIRST, { choice: 'rolled' })).rejects.toThrow(
      /tracking|monthly reserve/i,
    );
    expect(usePayPeriodsStore.getState().byId[FIRST]?.leftoverChoice).toBeNull();
  });
  it('does not close a paycheck using unknown reserve history', async () => {
    const id = await createMiniBudget({ name: 'Holiday', startDate: null, endDate: null });
    await useMiniBudgetFundingStore.getState().save({
      id: 'unknown-source',
      allowanceId: id,
      source: 'savings',
      goalId: 'missing',
      amountCents: 1000,
    });
    await expect(decideLeftover(FIRST, { choice: 'rolled' })).rejects.toThrow(
      /availability|choice/i,
    );
    expect(usePayPeriodsStore.getState().byId[FIRST]?.leftoverChoice).toBeNull();
  });
  it('money a paycheck sets aside for a mini budget is not left over', async () => {
    const id = await createMiniBudget({ name: 'Christmas', startDate: null, endDate: null });
    await setPaycheckFunding(id, FIRST, 20000);
    expect(calculateLeftover(FIRST)).toBe(60000 - 20000);
  });

  it('spending past what was set aside is not left over either', async () => {
    const id = await createMiniBudget({ name: 'Christmas', startDate: null, endDate: null });
    await setPaycheckFunding(id, FIRST, 20000);
    await savePurchase({ amountCents: 25000, allowanceId: id, date: '2026-12-07', note: '' });
    expect(calculateLeftover(FIRST)).toBe(60000 - 20000 - 5000);
  });
});

describe('carryovers', () => {
  it('estimates the next paycheck from this one until we decide', () => {
    expect(getCarryovers('2026-12-18')[SECOND]?.calculatedCents).toBe(60000);
  });

  it('uses a corrected amount, and goes back to the estimate when cleared', async () => {
    await saveCarryoverCorrection(SECOND, 12345);
    expect(getCarryovers('2026-12-18')[SECOND]).toEqual({
      cents: 12345,
      calculatedCents: 60000,
      isCorrected: true,
    });
    await saveCarryoverCorrection(SECOND, null);
    expect(getCarryovers('2026-12-18')[SECOND]?.cents).toBe(60000);
  });

  it('replaces an old "Left over" income entry so it is not counted twice', async () => {
    await useIncomeEntriesStore.getState().save({
      id: `rollover_${FIRST}`,
      sourceId: null,
      source: 'other',
      name: 'Left over from Dec 4 paycheck',
      date: '2026-12-18',
      periodId: SECOND,
      expectedCents: 60000,
      actualCents: 60000,
      isReceived: true,
      notes: '',
      deleted: false,
    });
    expect(getCarryovers('2026-12-18')[SECOND]?.cents).toBe(0);
    await saveCarryoverCorrection(SECOND, 50000);
    expect(income().filter((entry) => entry.periodId === SECOND)).toEqual([]);
    expect(getCarryovers('2026-12-18')[SECOND]?.cents).toBe(50000);
  });
});

describe('listPeriodsNeedingDecision', () => {
  it('asks about a period once it is over', () => {
    expect(listPeriodsNeedingDecision('2026-12-17')).toEqual([]);
    expect(listPeriodsNeedingDecision('2026-12-18').map((period) => period.id)).toEqual([FIRST]);
  });
});

describe('decideLeftover', () => {
  it('keeps the paycheck open when its selected savings goal is no longer available', async () => {
    const goalId = await saveSavingsGoal({
      name: 'Trip',
      balanceCents: 0,
      targetCents: null,
      targetDate: null,
    });
    await removeSavingsGoal(goalId);
    await expect(decideLeftover(FIRST, { choice: 'saved', goalId })).rejects.toThrow(
      'no longer available',
    );
    expect(usePayPeriodsStore.getState().byId[FIRST]?.leftoverChoice).toBeNull();
    expect(Object.values(useSavingsPlansStore.getState().byId)).toEqual([]);
  });
  it('rolls the leftover into the next paycheck as "From last paycheck"', async () => {
    await decideLeftover(FIRST, { choice: 'rolled' });
    expect(usePayPeriodsStore.getState().byId[FIRST]).toMatchObject({
      leftoverChoice: 'rolled',
      leftoverAmountCents: 60000,
      status: 'closed',
    });
    expect(getCarryovers('2026-12-18')[SECOND]?.cents).toBe(60000);
    expect(income().filter((entry) => entry.periodId === SECOND)).toEqual([]);
    expect(listPeriodsNeedingDecision('2026-12-18')).toEqual([]);
  });

  it('carries a shortfall into the next paycheck when we choose to', async () => {
    await savePurchase({
      amountCents: 100000,
      allowanceId: 'cat-misc',
      date: '2026-12-07',
      note: '',
    });
    await decideLeftover(FIRST, { choice: 'rolled' });
    expect(getCarryovers('2026-12-18')[SECOND]?.cents).toBe(-40000);
  });

  it('counts the rollover once if both of us choose it', async () => {
    await decideLeftover(FIRST, { choice: 'rolled' });
    await decideLeftover(FIRST, { choice: 'rolled' });
    expect(getCarryovers('2026-12-18')[SECOND]?.cents).toBe(60000);
  });

  it('reserves the leftover without claiming it was transferred', async () => {
    const goalId = await saveSavingsGoal({
      name: 'Emergency fund',
      balanceCents: 100000,
      targetCents: null,
      targetDate: null,
    });
    await decideLeftover(FIRST, { choice: 'saved', goalId });
    expect(useSavingsGoalsStore.getState().byId[goalId]?.balanceCents).toBe(100000);
    expect(Object.values(useSavingsActivityStore.getState().byId)).toEqual([]);
    expect(Object.values(useSavingsPlansStore.getState().byId)).toEqual([
      expect.objectContaining({
        goalId,
        amountCents: 60000,
        periodId: FIRST,
        date: '2026-12-17',
        isTransferred: false,
      }),
    ]);
    expect(usePayPeriodsStore.getState().byId[FIRST]?.leftoverChoice).toBe('saved');
  });

  it('makes a "Savings" goal when we have none yet', async () => {
    await decideLeftover(FIRST, { choice: 'saved', goalId: null });
    expect(Object.values(useSavingsGoalsStore.getState().byId)).toEqual([
      expect.objectContaining({ name: 'Savings', balanceCents: 0 }),
    ]);
  });

  it('leaves the money where it is', async () => {
    await decideLeftover(FIRST, { choice: 'left' });
    expect(usePayPeriodsStore.getState().byId[FIRST]?.leftoverChoice).toBe('left');
    expect(getCarryovers('2026-12-18')[SECOND]?.cents).toBe(0);
  });
});
